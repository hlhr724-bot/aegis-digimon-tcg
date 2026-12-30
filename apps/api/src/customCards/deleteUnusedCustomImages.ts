import type { Queryable } from "#api/db/migrator";
import { customStorageLimits } from "#api/customCards/customStorageLimits";

type Params = { database: Queryable; accountId: string };

export async function deleteUnusedCustomImages({ database, accountId }: Params): Promise<void> {
  await database.query(
    `UPDATE custom_set_cards SET art_image_hash=NULL, face_image_hash=NULL
     WHERE set_id IN (SELECT id FROM custom_sets WHERE account_id=$1 AND deleted_at IS NOT NULL)`,
    [accountId],
  );
  const { rows: used } = await database.query<{ hash: string }>(
    `SELECT c.art_image_hash AS hash FROM custom_set_cards c JOIN custom_sets s ON s.id=c.set_id
     WHERE s.account_id=$1 AND c.art_image_hash IS NOT NULL
     UNION SELECT c.face_image_hash AS hash FROM custom_set_cards c JOIN custom_sets s ON s.id=c.set_id
     WHERE s.account_id=$1 AND c.face_image_hash IS NOT NULL
     UNION SELECT s.cover_image_hash AS hash FROM custom_sets s
     WHERE s.account_id=$1 AND s.cover_image_hash IS NOT NULL
     UNION SELECT s.icon_image_hash AS hash FROM custom_sets s
     WHERE s.account_id=$1 AND s.icon_image_hash IS NOT NULL
     UNION SELECT p.hash AS hash FROM custom_published_images p JOIN custom_sets s ON s.id=p.set_id
     WHERE s.account_id=$1`,
    [accountId],
  );
  const { rows: released } = await database.query<{ hash: string }>(
    `DELETE FROM custom_image_uploads WHERE account_id=$1 AND created_at<$2 AND NOT (hash = ANY($3::text[]))
     RETURNING hash`,
    [accountId, Date.now() - customStorageLimits.unusedImageGraceMs, used.map(({ hash }) => hash)],
  );
  for (const { hash } of released) {
    await database.query(
      "DELETE FROM custom_images WHERE hash=$1 AND hash NOT IN (SELECT hash FROM custom_image_uploads WHERE hash=$1)",
      [hash],
    );
  }
}
