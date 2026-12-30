import type { CustomBuildCard } from "#shared/customCards/CustomBuildContracts";
import { requireCustomCardIds } from "#shared/customCards/requireCustomCardIds";
import { compiledEffects } from "#shared/effects/data";

export function registerCustomCompiledCards(cards: readonly CustomBuildCard[]): void {
  requireCustomCardIds(cards.map(({ definition }) => definition.cardId));
  for (const { definition, compiled } of cards) {
    if (compiled !== null) {
      compiledEffects[definition.cardId] = compiled;
    }
  }
}
