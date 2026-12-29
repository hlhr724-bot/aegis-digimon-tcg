import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";

export const customSetSharedCondition = {
  sql: "s.deleted_at IS NULL AND s.moderation_state=$1 AND s.visibility<>$2 AND s.published_build IS NOT NULL",
  values: [CustomSetModerationState.OK.value, CustomSetVisibility.DRAFT.value],
} as const;
