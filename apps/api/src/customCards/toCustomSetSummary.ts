import type { CustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import type { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import type { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import type { CardColor } from "@aegis/shared/schema/enums";
import { toCustomBuildSummary, type CustomBuildSummaryRow } from "#api/customCards/toCustomBuildSummary";

export type CustomSetSummaryRow = CustomBuildSummaryRow & {
  account_id: string;
  set_code: string;
  name: string;
  description: string;
  cover_image_hash: string | null;
  icon_image_hash: string | null;
  last_played_at: string | null;
  visibility: CustomSetVisibility;
  listing_requested_at: string | null;
  moderation_state: CustomSetModerationState;
  allows_copies: boolean;
  updated_at: string;
  author_name: string;
  colors: CardColor[];
};

export function toCustomSetSummary(row: CustomSetSummaryRow): CustomSetSummary {
  return {
    setId: row.set_id,
    setCode: row.set_code,
    name: row.name,
    description: row.description,
    authorName: row.author_name,
    coverImageHash: row.cover_image_hash,
    iconImageHash: row.icon_image_hash,
    colors: row.colors,
    lastPlayedAt: row.last_played_at === null ? null : Number(row.last_played_at),
    latestBuild: toCustomBuildSummary(row),
  };
}
