import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import type { CustomBuildSummary } from "@aegis/shared/customCards/CustomBuildContracts";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CustomSetPage, ListedCustomSetsResponse } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { CustomSetSort } from "@aegis/shared/customCards/CustomSetSort";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import type { Account, AccountStore } from "#api/accounts/AccountStore";
import { customBuildSummaryColumns } from "#api/customCards/customBuildSummaryColumns";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { customSetSharedCondition } from "#api/customCards/customSetSharedCondition";
import { customSetSummarySql } from "#api/customCards/customSetSummarySql";
import { isCustomSetCopyable } from "#api/customCards/isCustomSetCopyable";
import { toCustomBuildSummary, type CustomBuildSummaryRow } from "#api/customCards/toCustomBuildSummary";
import { toCustomSetSummary, type CustomSetSummaryRow } from "#api/customCards/toCustomSetSummary";

type ListParams = { search: string; sort: CustomSetSort; page: number };
type PageParams = { setId: string; viewer: Pick<Account, "id" | "isAdmin"> | undefined };

const orderBySort: Record<CustomSetSort, string> = {
  [CustomSetSort.NEW.value]: "s.listed_at DESC, s.id",
  [CustomSetSort.PLAYED.value]: "COALESCE(s.last_played_at, 0) DESC, s.listed_at DESC, s.id",
};

export class CustomCatalogStore {
  constructor(private readonly accounts: AccountStore) {}

  async listListed({ search, sort, page }: ListParams): Promise<ListedCustomSetsResponse> {
    await this.accounts.ensureReady();
    const pageSize = customCardLimits.listedSetsPerPage;
    const { rows } = await this.accounts.pool.query<CustomSetSummaryRow>(
      `${customSetSummarySql}
       WHERE s.visibility=$6 AND ${customSetSharedCondition.sql}
         AND ($3::text='' OR strpos(lower(s.name), $3::text)>0 OR strpos(lower(s.set_code), $3::text)>0
           OR strpos(lower(a.display_name), $3::text)>0)
       ORDER BY ${orderBySort[sort]} LIMIT $4 OFFSET $5`,
      [
        ...customSetSharedCondition.values,
        search.toLowerCase(),
        pageSize + 1,
        (page - 1) * pageSize,
        CustomSetVisibility.LISTED.value,
      ],
    );
    return { sets: rows.slice(0, pageSize).map(toCustomSetSummary), hasMore: rows.length > pageSize };
  }

  async getPage({ setId, viewer }: PageParams): Promise<CustomSetPage> {
    await this.accounts.ensureReady();
    const { rows } = await this.accounts.pool.query<CustomSetSummaryRow>(
      `${customSetSummarySql} WHERE s.id=$1 AND s.deleted_at IS NULL`,
      [setId],
    );
    const set = rows[0];
    const isOwner = set !== undefined && set.account_id === viewer?.id;
    if (set === undefined || !(isShared(set) || isOwner || viewer?.isAdmin)) {
      throw new CustomCardsFailure(CustomCardsError.SET_NOT_FOUND.value);
    }
    return {
      ...toCustomSetSummary(set),
      visibility: set.visibility,
      isOwner,
      canCopy:
        !isOwner &&
        isShared(set) &&
        isCustomSetCopyable({
          allowsCopies: set.allows_copies,
          updatedAt: Number(set.updated_at),
          publishedAt: Number(set.created_at),
        }),
      libraryBuild: viewer === undefined ? null : await this.findLibraryBuild({ setId, accountId: viewer.id }),
      builds: await this.listPublishedBuilds(setId),
    };
  }

  private async findLibraryBuild({ setId, accountId }: { setId: string; accountId: string }): Promise<number | null> {
    const { rows } = await this.accounts.pool.query<{ build: number }>(
      "SELECT build FROM custom_set_library WHERE account_id=$1 AND set_id=$2",
      [accountId, setId],
    );
    return rows[0]?.build ?? null;
  }

  private async listPublishedBuilds(setId: string): Promise<CustomBuildSummary[]> {
    const { rows } = await this.accounts.pool.query<CustomBuildSummaryRow>(
      `SELECT ${customBuildSummaryColumns} FROM custom_set_builds b
       WHERE b.set_id=$1 AND b.kind=$2 ORDER BY b.build DESC`,
      [setId, CustomBuildKind.PUBLISHED.value],
    );
    return rows.map(toCustomBuildSummary);
  }
}

function isShared(set: CustomSetSummaryRow): boolean {
  return (
    set.moderation_state === CustomSetModerationState.OK.value && set.visibility !== CustomSetVisibility.DRAFT.value
  );
}
