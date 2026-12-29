import { countFreeCustomCardSlots } from "#shared/customCards/countFreeCustomCardSlots";
import type { OwnCustomSetSummary } from "#shared/customCards/CustomSetContracts";

type Params = Pick<OwnCustomSetSummary, "cardCount" | "retiredCardNumbers">;

export function canAddCustomCard(set: Params): boolean {
  return countFreeCustomCardSlots(set) > 0;
}
