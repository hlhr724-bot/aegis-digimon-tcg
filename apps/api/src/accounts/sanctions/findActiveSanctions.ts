import type { AccountSanction } from "@aegis/shared/moderation/AccountSanction";
import type { AccountSanctionKind } from "@aegis/shared/moderation/AccountSanctionKind";
import type { Queryable } from "#api/db/migrator";

type Params = { db: Queryable; accountId: string; now?: number };
type SanctionRow = { kind: AccountSanctionKind; reason: string; created_at: string; expires_at: string | null };

export async function findActiveSanctions({ db, accountId, now = Date.now() }: Params): Promise<AccountSanction[]> {
  const { rows } = await db.query<SanctionRow>(
    `SELECT kind, reason, created_at, expires_at FROM account_sanctions
     WHERE account_id=$1 AND lifted_at IS NULL AND (expires_at IS NULL OR expires_at>$2) ORDER BY id`,
    [accountId, now],
  );
  return rows.map((row) => ({
    kind: row.kind,
    reason: row.reason,
    createdAt: Number(row.created_at),
    expiresAt: row.expires_at === null ? null : Number(row.expires_at),
  }));
}
