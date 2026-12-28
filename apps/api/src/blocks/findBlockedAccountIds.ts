import type { Queryable } from "#api/db/migrator";

type Params = { db: Queryable; accountId: string };
type BlockRow = { blocker_id: string; blocked_id: string };

export async function findBlockedAccountIds({ db, accountId }: Params): Promise<ReadonlySet<string>> {
  const { rows } = await db.query<BlockRow>(
    "SELECT blocker_id, blocked_id FROM account_blocks WHERE blocker_id=$1 OR blocked_id=$1",
    [accountId],
  );
  return new Set(rows.map((row) => (row.blocker_id === accountId ? row.blocked_id : row.blocker_id)));
}
