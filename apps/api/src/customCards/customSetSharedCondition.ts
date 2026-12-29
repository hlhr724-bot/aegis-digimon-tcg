import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";

export const customSetSharedCondition = `s.deleted_at IS NULL AND s.moderation_state='${CustomSetModerationState.OK.value}' AND s.visibility<>'${CustomSetVisibility.DRAFT.value}' AND s.published_build IS NOT NULL`;
