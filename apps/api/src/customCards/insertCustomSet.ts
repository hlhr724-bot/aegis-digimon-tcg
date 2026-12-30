import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CreateCustomSetRequest } from "@aegis/shared/customCards/CustomSetContracts";
import type { Queryable } from "#api/db/migrator";
import { createCustomSetId } from "#api/customCards/createCustomSetId";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

type Params = { database: Queryable; accountId: string; input: CreateCustomSetRequest };

export async function insertCustomSet({ database, accountId, input }: Params): Promise<string> {
  const setId = createCustomSetId();
  const inserted = await database.query(
    `INSERT INTO custom_sets (id, account_id, set_code, name, description, created_at, updated_at)
     SELECT $1::text, $2::uuid, $3::text, $4::text, $5::text, $6::bigint, $6::bigint
     FROM (SELECT count(*) AS total FROM custom_sets WHERE account_id=$2::uuid AND deleted_at IS NULL) owned
     WHERE owned.total < $7::integer`,
    [setId, accountId, input.setCode, input.name, input.description, Date.now(), customCardLimits.setsPerAccount],
  );
  if (inserted.rowCount !== 1) {
    throw new CustomCardsFailure(CustomCardsError.LIMIT_REACHED.value);
  }
  return setId;
}
