import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { Queryable } from "#api/db/migrator";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

type Params = { database: Queryable; accountId: string; setId: string };

export async function requireOwnCustomSet({ database, accountId, setId }: Params): Promise<void> {
  const { rows } = await database.query(
    "SELECT 1 FROM custom_sets WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL",
    [setId, accountId],
  );
  if (rows.length === 0) {
    throw new CustomCardsFailure(CustomCardsError.SET_NOT_FOUND.value);
  }
}
