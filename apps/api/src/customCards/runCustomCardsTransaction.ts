import type { PoolClient } from "pg";
import type { AccountStore } from "#api/accounts/AccountStore";

type Params<Result> = {
  accounts: AccountStore;
  accountId: string;
  work: (database: PoolClient) => Promise<Result>;
};

export async function runCustomCardsTransaction<Result>({
  accounts,
  accountId,
  work,
}: Params<Result>): Promise<Result> {
  await accounts.ensureReady();
  const database = await accounts.pool.connect();
  try {
    await database.query("BEGIN");
    await database.query("SELECT 1 FROM accounts WHERE id=$1 FOR UPDATE", [accountId]);
    const result = await work(database);
    await database.query("COMMIT");
    return result;
  } catch (error) {
    await database.query("ROLLBACK");
    throw error;
  } finally {
    database.release();
  }
}
