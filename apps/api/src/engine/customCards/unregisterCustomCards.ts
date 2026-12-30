import type { CustomCardDefinition } from "@aegis/shared/customCards/CustomCardDefinition";
import { releaseCustomCardDefinitions } from "@aegis/shared/customCards/releaseCustomCardDefinitions";
import { printedKeywordCache } from "#api/engine/combat/printedKeywordCache";
import { unregisterIrCard } from "#api/engine/effects/interpreter/registration/unregisterIrCard";

export function unregisterCustomCards(definitions: readonly CustomCardDefinition[]): void {
  for (const { cardId, effectText = "", inheritedEffectText = "" } of definitions) {
    unregisterIrCard(cardId);
    printedKeywordCache.delete(effectText);
    printedKeywordCache.delete(inheritedEffectText);
  }
  releaseCustomCardDefinitions(definitions.map(({ cardId }) => cardId));
}
