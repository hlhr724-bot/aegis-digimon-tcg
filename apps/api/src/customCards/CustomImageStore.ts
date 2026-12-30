import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import { createHash } from "node:crypto";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { Account, AccountStore } from "#api/accounts/AccountStore";
import { AvatarImageError, inspectAvatarImage, type AvatarImage } from "#api/accounts/avatarImage";
import { moderateAvatarImage } from "#api/accounts/moderateAvatarImage";
import type { Queryable } from "#api/db/migrator";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { CustomCardsRouteError } from "#api/customCards/CustomCardsRouteError";
import { customSetSharedCondition } from "#api/customCards/customSetSharedCondition";
import { customStorageLimits } from "#api/customCards/customStorageLimits";
import { deleteUnusedCustomImages } from "#api/customCards/deleteUnusedCustomImages";
import { requireOwnCustomSet } from "#api/customCards/requireOwnCustomSet";
import { runCustomCardsTransaction } from "#api/customCards/runCustomCardsTransaction";

type SetTarget = { accountId: string; setId: string };
type SaveParams = { accountId: string; bytes: Buffer };
type ReadParams = { hash: string; viewer: Pick<Account, "id" | "isAdmin"> | undefined };
type QuotaParams = { accountId: string; hash: string; byteSize: number; database: Queryable };
type StoredImage = { bytes: Buffer; contentType: string; isPublic: boolean };

export class CustomImageStore {
  constructor(private readonly accounts: AccountStore) {}

  async requireSet({ accountId, setId }: SetTarget): Promise<void> {
    await this.accounts.ensureReady();
    await requireOwnCustomSet({ database: this.accounts.pool, accountId, setId });
  }

  async save({ accountId, bytes }: SaveParams): Promise<string> {
    const image = inspectCustomImage(bytes);
    const hash = createHash("sha256").update(image.bytes).digest("hex");
    await runCustomCardsTransaction({
      accounts: this.accounts,
      accountId,
      work: (database) => requireQuota({ accountId, hash, byteSize: image.bytes.length, database }),
    });
    await requireAllowedImage(image);
    await runCustomCardsTransaction({
      accounts: this.accounts,
      accountId,
      work: async (database) => {
        const now = Date.now();
        await requireQuota({ accountId, hash, byteSize: image.bytes.length, database });
        await database.query(
          `INSERT INTO custom_images (hash, content_type, bytes, byte_size, width, height, created_at)
           VALUES ($1,$2,decode($3,'base64'),$4,$5,$6,$7) ON CONFLICT (hash) DO NOTHING`,
          [hash, image.contentType, image.bytes.toString("base64"), image.bytes.length, image.width, image.height, now],
        );
        await database.query(
          `INSERT INTO custom_image_uploads (account_id, hash, created_at)
           VALUES ($1,$2,$3) ON CONFLICT (account_id, hash) DO UPDATE SET created_at=excluded.created_at`,
          [accountId, hash, now],
        );
      },
    });
    return hash;
  }

  async read({ hash, viewer }: ReadParams): Promise<StoredImage> {
    await this.accounts.ensureReady();
    const { rows } = await this.accounts.pool.query<{ bytes: string; content_type: string }>(
      "SELECT encode(bytes, 'base64') AS bytes, content_type FROM custom_images WHERE hash=$1",
      [hash],
    );
    const image = rows[0];
    const isPublic = image !== undefined && (await this.isPublic(hash));
    if (image === undefined || (!isPublic && !(await this.isPrivatelyReadable({ hash, viewer })))) {
      throw new CustomCardsFailure(CustomCardsError.IMAGE_NOT_FOUND.value);
    }
    return { bytes: Buffer.from(image.bytes, "base64"), contentType: image.content_type, isPublic };
  }

  private async isPublic(hash: string): Promise<boolean> {
    const { rows: published } = await this.accounts.pool.query(
      `SELECT 1 FROM custom_published_images p JOIN custom_sets s ON s.id=p.set_id
       WHERE p.hash=$1 AND s.moderation_state=$2 AND s.visibility<>$3 LIMIT 1`,
      [hash, CustomSetModerationState.OK.value, CustomSetVisibility.DRAFT.value],
    );
    if (published.length > 0) {
      return true;
    }
    const { rows: covers } = await this.accounts.pool.query(
      `SELECT 1 FROM custom_sets s WHERE s.cover_image_hash=$3 AND ${customSetSharedCondition.sql} LIMIT 1`,
      [...customSetSharedCondition.values, hash],
    );
    return covers.length > 0;
  }

  private async isPrivatelyReadable({ hash, viewer }: ReadParams): Promise<boolean> {
    if (viewer === undefined || viewer.isAdmin) {
      return viewer !== undefined;
    }
    const { rows } = await this.accounts.pool.query(
      "SELECT 1 FROM custom_image_uploads WHERE account_id=$1 AND hash=$2",
      [viewer.id, hash],
    );
    return rows.length > 0;
  }
}

async function requireQuota(params: QuotaParams): Promise<void> {
  if (await hasQuota(params)) {
    return;
  }
  await deleteUnusedCustomImages(params);
  if (!(await hasQuota(params))) {
    throw new CustomCardsFailure(CustomCardsError.LIMIT_REACHED.value);
  }
}

async function hasQuota({ accountId, hash, byteSize, database }: QuotaParams): Promise<boolean> {
  const { rows } = await database.query<{ total: string | null }>(
    `SELECT sum(i.byte_size) AS total FROM custom_image_uploads u JOIN custom_images i ON i.hash=u.hash
     WHERE u.account_id=$1 AND u.hash<>$2`,
    [accountId, hash],
  );
  return Number(rows[0]?.total ?? 0) + byteSize <= customStorageLimits.imageBytesPerAccount;
}

function inspectCustomImage(bytes: Buffer): AvatarImage {
  try {
    return inspectAvatarImage(bytes, customCardLimits.imageMaxBytes);
  } catch (error) {
    if (!(error instanceof AvatarImageError)) {
      throw error;
    }
    throw new CustomCardsFailure(
      error.reason === "too_large" ? CustomCardsError.IMAGE_TOO_LARGE.value : CustomCardsError.INVALID_IMAGE.value,
    );
  }
}

async function requireAllowedImage(image: AvatarImage): Promise<void> {
  const verdict = await moderateAvatarImage(image);
  if (verdict === "nsfw") {
    throw new CustomCardsFailure(CustomCardsRouteError.NSFW_IMAGE.value);
  }
  if (verdict === "unavailable") {
    throw new CustomCardsFailure(CustomCardsRouteError.MODERATION_UNAVAILABLE.value);
  }
}
