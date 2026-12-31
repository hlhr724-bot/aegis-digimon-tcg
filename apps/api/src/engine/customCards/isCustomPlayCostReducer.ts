import { isCustomCardId } from "@aegis/shared/customCards/isCustomCardId";
import type { CardEffect } from "@aegis/shared/effects/ir/card";

type Params = { cardId: string; effect: CardEffect };

export function isCustomPlayCostReducer({ cardId, effect }: Params): boolean {
  if (!isCustomCardId(cardId) || effect.trigger !== "Static" || effect.condition !== undefined) {
    return false;
  }
  return (
    effect.actions.length > 0 &&
    effect.actions.every(
      (action) =>
        action.kind === "Replacement" &&
        action.event === "wouldBePlayed" &&
        action.mode === "reduceCost" &&
        action.sourceFilter?.isSelfRef === true &&
        (action.additionalEffects === undefined || action.cost !== undefined),
    )
  );
}
