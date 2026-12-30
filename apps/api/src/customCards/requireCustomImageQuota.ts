import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { Queryable } from "#api/db/migrator";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { customStorageLimits } from "#api/customCards/customStorageLimits";
import { deleteUnusedCustomImages } from "#api/customCards/deleteUnusedCustomImages";

type NewImage = { hash: string; byteSize: number };
type Params = { database: Queryable; accountId: string; newImage?: NewImage };

export async function requireCustomImageQuota(params: Params): Promise<void> {
  if (await hasQuota(params)) {
    return;
  }
  await deleteUnusedCustomImages(params);
  if (!(await hasQuota(params))) {
    throw new CustomCardsFailure(CustomCardsError.LIMIT_REACHED.value);
  }
}

async function hasQuota({ database, accountId, newImage }: Params): Promise<boolean> {
  const { rows } = await database.query<{ total: string | null }>(
    `SELECT sum(i.byte_size) AS total FROM custom_image_uploads u JOIN custom_images i ON i.hash=u.hash
     WHERE u.account_id=$1 AND u.hash<>$2`,
    [accountId, newImage?.hash ?? ""],
  );
  return Number(rows[0]?.total ?? 0) + (newImage?.byteSize ?? 0) <= customStorageLimits.imageBytesPerAccount;
}
