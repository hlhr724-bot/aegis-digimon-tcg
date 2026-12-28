import { AccountRole } from "@aegis/shared/account/AccountRole";
import type { AccountSanction } from "@aegis/shared/moderation/AccountSanction";
import type { AccountSanctionKind } from "@aegis/shared/moderation/AccountSanctionKind";
import type { PoolClient } from "pg";
import type { AccountStore } from "#api/accounts/AccountStore";
import { findActiveSanctions } from "#api/accounts/sanctions/findActiveSanctions";
import { runFriendTransaction } from "#api/friends/runFriendTransaction";

type LiftParams = { accountId: string; kind: AccountSanctionKind; actorId: string; now?: number };
type ImposeParams = LiftParams & { reason: string; days: number | null; feedbackId?: number };
type LiftWithParams = Required<LiftParams> & { db: PoolClient };
type ImposeResult = { sanctions: AccountSanction[] } | { error: "account_not_found" | "cannot_sanction_admin" };

const DAY_MS = 24 * 60 * 60 * 1000;

export class AccountSanctionStore {
  constructor(private readonly accounts: AccountStore) {}

  async list(accountId: string): Promise<AccountSanction[]> {
    await this.accounts.ensureReady();
    return findActiveSanctions({ db: this.accounts.pool, accountId });
  }

  async impose({
    accountId,
    kind,
    actorId,
    reason,
    days,
    feedbackId,
    now = Date.now(),
  }: ImposeParams): Promise<ImposeResult> {
    return runFriendTransaction<ImposeResult>({
      accounts: this.accounts,
      accountIds: [accountId],
      run: async (db) => {
        const { rows } = await db.query<{ roles: string[] }>("SELECT roles FROM accounts WHERE id=$1", [accountId]);
        if (!rows[0]) {
          return { error: "account_not_found" };
        }
        if (rows[0].roles.includes(AccountRole.ADMIN.value)) {
          return { error: "cannot_sanction_admin" };
        }
        await liftWith({ db, accountId, kind, actorId, now });
        await db.query(
          `INSERT INTO account_sanctions (account_id, kind, reason, feedback_id, created_by, created_at, expires_at)
           VALUES ($1, $2, $3, (SELECT id FROM feedback_reports WHERE id=$4), $5, $6, $7)`,
          [accountId, kind, reason, feedbackId ?? null, actorId, now, days === null ? null : now + days * DAY_MS],
        );
        return { sanctions: await findActiveSanctions({ db, accountId, now }) };
      },
    });
  }

  async lift({ accountId, kind, actorId, now = Date.now() }: LiftParams): Promise<AccountSanction[]> {
    return runFriendTransaction({
      accounts: this.accounts,
      accountIds: [accountId],
      run: async (db) => {
        await liftWith({ db, accountId, kind, actorId, now });
        return findActiveSanctions({ db, accountId, now });
      },
    });
  }
}

async function liftWith({ db, accountId, kind, actorId, now }: LiftWithParams): Promise<void> {
  await db.query(
    `UPDATE account_sanctions SET lifted_at=$4, lifted_by=$3
     WHERE account_id=$1 AND kind=$2 AND lifted_at IS NULL AND (expires_at IS NULL OR expires_at>$4)`,
    [accountId, kind, actorId, now],
  );
}
