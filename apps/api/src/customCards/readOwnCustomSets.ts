import type { CustomBuildSummary } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CustomListingStatus } from "@aegis/shared/customCards/CustomListingStatus";
import type { OwnCustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import type { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import type { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import type { Queryable } from "#api/db/migrator";
import { customBuildSummaryColumns } from "#api/customCards/customBuildSummaryColumns";
import { getCustomCardColors } from "#api/customCards/getCustomCardColors";
import { toCustomBuildSummary, type CustomBuildSummaryRow } from "#api/customCards/toCustomBuildSummary";

type SetRow = {
  id: string;
  set_code: string;
  name: string;
  description: string;
  author_name: string;
  cover_image_hash: string | null;
  icon_image_hash: string | null;
  last_played_at: string | null;
  visibility: CustomSetVisibility;
  listing_status: CustomListingStatus;
  listing_note: string | null;
  moderation_state: CustomSetModerationState;
  moderation_note: string | null;
  retired_card_numbers: number[];
  allows_copies: boolean;
  updated_at: string;
};

type Params = { database: Queryable; accountId: string };

export async function readOwnCustomSets({ database, accountId }: Params): Promise<OwnCustomSetSummary[]> {
  const { rows: sets } = await database.query<SetRow>(
    `SELECT s.id, s.set_code, s.name, s.description, a.display_name AS author_name, s.cover_image_hash,
       s.icon_image_hash, s.last_played_at, s.visibility, s.listing_status, s.listing_note, s.moderation_state, s.moderation_note,
       s.updated_at, s.retired_card_numbers, s.allows_copies
     FROM custom_sets s JOIN accounts a ON a.id=s.account_id
     WHERE s.account_id=$1 AND s.deleted_at IS NULL ORDER BY s.created_at, s.id`,
    [accountId],
  );
  const { rows: cards } = await database.query<{ set_id: string; facts: CustomCardFacts }>(
    `SELECT c.set_id, c.facts FROM custom_set_cards c JOIN custom_sets s ON s.id=c.set_id
     WHERE s.account_id=$1 AND s.deleted_at IS NULL`,
    [accountId],
  );
  const { rows: builds } = await database.query<CustomBuildSummaryRow>(
    `SELECT ${customBuildSummaryColumns}
     FROM custom_sets s JOIN custom_set_builds b ON b.set_id=s.id AND b.build=s.published_build
     WHERE s.account_id=$1 AND s.deleted_at IS NULL`,
    [accountId],
  );
  const latestBuilds = new Map<string, CustomBuildSummary>(
    builds.map((build) => [build.set_id, toCustomBuildSummary(build)]),
  );
  return sets.map((set) => {
    const setCards = cards.filter((card) => card.set_id === set.id);
    return {
      setId: set.id,
      setCode: set.set_code,
      name: set.name,
      description: set.description,
      authorName: set.author_name,
      coverImageHash: set.cover_image_hash,
      iconImageHash: set.icon_image_hash,
      colors: getCustomCardColors(setCards),
      lastPlayedAt: set.last_played_at === null ? null : Number(set.last_played_at),
      latestBuild: latestBuilds.get(set.id) ?? null,
      visibility: set.visibility,
      listing: { status: set.listing_status, note: set.listing_note },
      moderation: { state: set.moderation_state, note: set.moderation_note },
      allowsCopies: set.allows_copies,
      cardCount: setCards.length,
      ...(set.retired_card_numbers.length > 0 ? { retiredCardNumbers: set.retired_card_numbers } : {}),
      updatedAt: Number(set.updated_at),
    };
  });
}
