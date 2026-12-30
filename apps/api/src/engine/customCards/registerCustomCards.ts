import { registerCustomCardDefinitions } from "@aegis/shared/customCards/registerCustomCardDefinitions";
import type { CheckedCustomBuild } from "#api/engine/customCards/checkCustomBuild";
import { unregisterCustomCards } from "#api/engine/customCards/unregisterCustomCards";
import { registerIrCard } from "#api/engine/effects/interpreter/registration/module";

export function registerCustomCards({ definitions, scripts }: CheckedCustomBuild): void {
  unregisterCustomCards(definitions);
  registerCustomCardDefinitions(definitions);
  for (const [cardId, script] of scripts) {
    registerIrCard(cardId, script);
  }
}
