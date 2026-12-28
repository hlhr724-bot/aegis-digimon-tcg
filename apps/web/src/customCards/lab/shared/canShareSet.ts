import type { OwnCustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";

export function canShareSet({
  latestBuild,
  visibility,
  moderation,
}: Pick<OwnCustomSetSummary, "latestBuild" | "visibility" | "moderation">): boolean {
  return (
    latestBuild !== null &&
    visibility !== CustomSetVisibility.DRAFT.value &&
    moderation.state === CustomSetModerationState.OK.value
  );
}
