import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { LibraryCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import type { AccountStore } from "#api/accounts/AccountStore";
import { customBuildSummaryColumns } from "#api/customCards/customBuildSummaryColumns";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { customSetSharedCondition } from "#api/customCards/customSetSharedCondition";
import { customSetSummarySql } from "#api/customCards/customSetSummarySql";
import { runCustomCardsTransaction } from "#api/customCards/runCustomCardsTransaction";
import { toCustomBuildSummary, type CustomBuildSummaryRow } from "#api/customCards/toCustomBuildSummary";
import { toCustomSetSummary, type CustomSetSummaryRow } from "#api/customCards/toCustomSetSummary";

type SetTarget = { accountId: string; setId: string };
type AddedBuildRow = CustomBuildSummaryRow & { added_at: string };

export class CustomLibraryStore {
  constructor(private readonly accounts: AccountStore) {}

  async list(accountId: string): Promise<LibraryCustomSet[]> {
    await this.accounts.ensureReady();
    const { rows: added } = await this.accounts.pool.query<AddedBuildRow>(
      `SELECT l.added_at, ${customBuildSummaryColumns}
       FROM custom_set_library l JOIN custom_set_builds b ON b.set_id=l.set_id AND b.build=l.build
       WHERE l.account_id=$1 ORDER BY l.added_at DESC, l.set_id`,
      [accountId],
    );
    const { rows: sets } = await this.accounts.pool.query<CustomSetSummaryRow>(
      `${customSetSummarySql} WHERE ${customSetSharedCondition.sql}
         AND s.id IN (SELECT set_id FROM custom_set_library WHERE account_id=$3)`,
      [...customSetSharedCondition.values, accountId],
    );
    const setsById = new Map(sets.map((set) => [set.set_id, set]));
    return added.flatMap((row) => {
      const set = setsById.get(row.set_id);
      return set === undefined
        ? []
        : [{ set: toCustomSetSummary(set), addedBuild: toCustomBuildSummary(row), addedAt: Number(row.added_at) }];
    });
  }

  async add({ accountId, setId }: SetTarget): Promise<LibraryCustomSet> {
    return runCustomCardsTransaction({
      accounts: this.accounts,
      accountId,
      work: async (database) => {
        const { rows } = await database.query<CustomSetSummaryRow>(
          `${customSetSummarySql} WHERE s.id=$3 AND ${customSetSharedCondition.sql}`,
          [...customSetSharedCondition.values, setId],
        );
        const set = rows[0];
        if (set === undefined) {
          throw new CustomCardsFailure(CustomCardsError.SET_NOT_FOUND.value);
        }
        if (set.account_id === accountId) {
          throw new CustomCardsFailure(CustomCardsError.OWN_SET.value);
        }
        const others = await database.query<{ count: string }>(
          `SELECT count(*) AS count FROM custom_set_library l JOIN custom_sets s ON s.id=l.set_id
           WHERE l.account_id=$3 AND l.set_id<>$4 AND ${customSetSharedCondition.sql}`,
          [...customSetSharedCondition.values, accountId, setId],
        );
        if (Number(others.rows[0]?.count) >= customCardLimits.librarySetsPerAccount) {
          throw new CustomCardsFailure(CustomCardsError.LIMIT_REACHED.value);
        }
        const addedAt = Date.now();
        await database.query(
          `INSERT INTO custom_set_library (account_id, set_id, build, added_at) VALUES ($1,$2,$3,$4)
           ON CONFLICT (account_id, set_id) DO UPDATE SET build=excluded.build, added_at=excluded.added_at`,
          [accountId, setId, set.build, addedAt],
        );
        return { set: toCustomSetSummary(set), addedBuild: toCustomBuildSummary(set), addedAt };
      },
    });
  }

  async remove({ accountId, setId }: SetTarget): Promise<void> {
    await this.accounts.ensureReady();
    await this.accounts.pool.query("DELETE FROM custom_set_library WHERE account_id=$1 AND set_id=$2", [
      accountId,
      setId,
    ]);
  }
}
