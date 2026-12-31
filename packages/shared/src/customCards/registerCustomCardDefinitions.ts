import type { CustomCardDefinition } from "#shared/customCards/CustomCardDefinition";
import { customCardDefinitions } from "#shared/customCards/customCardDefinitions";
import { refreshCustomNameExclusions } from "#shared/customCards/refreshCustomNameExclusions";
import { requireCustomCardIds } from "#shared/customCards/requireCustomCardIds";

export function registerCustomCardDefinitions(definitions: readonly CustomCardDefinition[]): void {
  requireCustomCardIds(definitions.map((definition) => definition.cardId));
  for (const definition of definitions) {
    customCardDefinitions.set(definition.cardId, definition);
  }
  refreshCustomNameExclusions();
}
