import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { Queryable } from "#api/db/migrator";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

type Params = { database: Queryable; accountId: string; setId: string };

export async function requireOwnCustomSet({
  database,
  accountId,
  setId,
}: Params): Promise<{ retiredCardNumbers: number[]; setCode: string }> {
  const { rows } = await database.query<{ retired_card_numbers: number[]; set_code: string }>(
    "SELECT retired_card_numbers, set_code FROM custom_sets WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL",
    [setId, accountId],
  );
  const row = rows[0];
  if (!row) {
    throw new CustomCardsFailure(CustomCardsError.SET_NOT_FOUND.value);
  }
  return { retiredCardNumbers: row.retired_card_numbers, setCode: row.set_code };
}
