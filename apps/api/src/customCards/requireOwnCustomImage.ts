import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { Queryable } from "#api/db/migrator";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

type Params = { database: Queryable; accountId: string; hash: string; isFace?: boolean };

export async function requireOwnCustomImage({ database, accountId, hash, isFace = false }: Params): Promise<void> {
  const { rows } = await database.query<{ content_type: string; width: number; height: number }>(
    `SELECT i.content_type, i.width, i.height FROM custom_image_uploads u JOIN custom_images i ON i.hash=u.hash
     WHERE u.account_id=$1 AND u.hash=$2`,
    [accountId, hash],
  );
  const image = rows[0];
  if (image === undefined) {
    throw new CustomCardsFailure(CustomCardsError.IMAGE_NOT_FOUND.value);
  }
  const { faceMimeType, faceWidth, faceHeight } = customCardLimits;
  if (isFace && (image.content_type !== faceMimeType || image.width !== faceWidth || image.height !== faceHeight)) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_IMAGE.value);
  }
}
