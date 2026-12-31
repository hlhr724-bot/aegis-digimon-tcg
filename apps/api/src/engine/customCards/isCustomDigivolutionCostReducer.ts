import { isCustomCardId } from "@aegis/shared/customCards/isCustomCardId";
import type { CardEffect } from "@aegis/shared/effects/ir/card";

type Params = { cardId: string; effect: CardEffect };

export function isCustomDigivolutionCostReducer({ cardId, effect }: Params): boolean {
  return (
    isCustomCardId(cardId) &&
    effect.trigger === "Static" &&
    effect.condition === undefined &&
    effect.actions.length > 0 &&
    effect.actions.every(
      (action) => action.kind === "Replacement" && action.event === "wouldDigivolve" && action.into?.isSelfRef === true,
    )
  );
}
