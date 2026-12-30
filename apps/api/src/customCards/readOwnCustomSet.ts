import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CustomShowcaseDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import type { CustomKeyword } from "@aegis/shared/customCards/CustomKeywordContracts";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import type { Queryable } from "#api/db/migrator";
import { customBuildSummaryColumns } from "#api/customCards/customBuildSummaryColumns";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { getCustomPublishBlockers } from "#api/customCards/getCustomPublishBlockers";
import { readCustomSetCards } from "#api/customCards/readCustomSetCards";
import { readOwnCustomSets } from "#api/customCards/readOwnCustomSets";
import { toCustomBuildSummary, type CustomBuildSummaryRow } from "#api/customCards/toCustomBuildSummary";

type Params = { database: Queryable; accountId: string; setId: string };

export async function readOwnCustomSet({ database, accountId, setId }: Params): Promise<OwnCustomSet> {
  const summary = (await readOwnCustomSets({ database, accountId })).find((set) => set.setId === setId);
  if (summary === undefined) {
    throw new CustomCardsFailure(CustomCardsError.SET_NOT_FOUND.value);
  }
  const { rows: contents } = await database.query<{ showcase_decks: CustomShowcaseDeck[]; keywords: CustomKeyword[] }>(
    "SELECT showcase_decks, keywords FROM custom_sets WHERE id=$1",
    [setId],
  );
  const { rows: builds } = await database.query<CustomBuildSummaryRow>(
    `SELECT ${customBuildSummaryColumns} FROM custom_set_builds b WHERE b.set_id=$1 ORDER BY b.build DESC`,
    [setId],
  );
  const set = {
    ...summary,
    cards: await readCustomSetCards({ database, setId }),
    showcaseDecks: contents[0]?.showcase_decks ?? [],
    keywords: contents[0]?.keywords ?? [],
    builds: builds.map(toCustomBuildSummary),
  };
  return { ...set, publishBlockers: getCustomPublishBlockers(set) };
}
