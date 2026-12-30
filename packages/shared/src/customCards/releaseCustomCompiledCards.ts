import { requireCustomCardIds } from "#shared/customCards/requireCustomCardIds";
import { compiledEffects } from "#shared/effects/data";

export function releaseCustomCompiledCards(cardIds: readonly string[]): void {
  requireCustomCardIds(cardIds);
  for (const cardId of cardIds) {
    delete compiledEffects[cardId];
  }
}
