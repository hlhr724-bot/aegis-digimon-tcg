import { registerCustomCardDefinitions } from "@aegis/shared/customCards/registerCustomCardDefinitions";
import type { CheckedCustomBuild } from "#api/engine/customCards/checkCustomBuild";
import { unregisterCustomCards } from "#api/engine/customCards/unregisterCustomCards";
import { registerIrCard } from "#api/engine/effects/interpreter/registration/module";

export function registerCustomCards({ definitions, scripts, keywordScripts }: CheckedCustomBuild): void {
  unregisterCustomCards({ definitions, keywordTokens: [...keywordScripts.keys()] });
  registerCustomCardDefinitions(definitions);
  for (const [cardId, script] of [...keywordScripts, ...scripts]) {
    registerIrCard(cardId, script);
  }
}
