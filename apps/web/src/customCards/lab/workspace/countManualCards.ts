import type { CustomSetCard } from "@aegis/shared/customCards/CustomSetContracts";
import { isManualCard } from "@/customCards/lab/workspace/isManualCard";

export function countManualCards(cards: readonly CustomSetCard[]): number {
  return cards.filter(isManualCard).length;
}
