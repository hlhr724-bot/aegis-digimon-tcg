import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomCardDefinition } from "@aegis/shared/customCards/CustomCardDefinition";
import { hasCustomScriptForTexts } from "@aegis/shared/customCards/hasCustomScriptForTexts";
import { isCardOfCustomBuild } from "@aegis/shared/customCards/isCardOfCustomBuild";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { CustomBuildRefusal } from "#api/engine/customCards/CustomBuildAcquisition";
import { checkCustomKeywords } from "#api/engine/customCards/checkCustomKeywords";
import { CustomBuildRefusalReason } from "#api/engine/customCards/CustomBuildRefusalReason";
import { resolveCustomKeywords } from "#api/engine/customCards/resolveCustomKeywords";

export interface CheckedCustomBuild {
  definitions: CustomCardDefinition[];
  scripts: Map<string, CompiledCard>;
  keywordScripts: Map<string, CompiledCard>;
}

export function checkCustomBuild(payload: CustomBuildPayload): CheckedCustomBuild | CustomBuildRefusal {
  const checkedKeywords = checkCustomKeywords(payload);
  if ("isLoaded" in checkedKeywords) {
    return checkedKeywords;
  }
  const { keywords, keywordScripts } = checkedKeywords;
  const definitions = new Map<string, CustomCardDefinition>();
  const scripts = new Map<string, CompiledCard>();
  for (const { definition, compiled } of payload.cards) {
    const { cardId } = definition;
    if (!isCardOfCustomBuild({ cardId, customBuild: payload })) {
      return { isLoaded: false, reason: CustomBuildRefusalReason.FOREIGN_CARD.value, cardId };
    }
    if (definitions.has(cardId)) {
      return { isLoaded: false, reason: CustomBuildRefusalReason.DUPLICATE_CARD.value, cardId };
    }
    const { optionEffect: optionEffectText, linkEffect: linkEffectText } = definition;
    const texts = { ...definition, optionEffectText, linkEffectText };
    if (definition.custom.isScripted !== hasCustomScriptForTexts({ texts, script: compiled })) {
      return { isLoaded: false, reason: CustomBuildRefusalReason.SCRIPT_MISMATCH.value, cardId };
    }
    definitions.set(cardId, definition);
    if (compiled === null) {
      continue;
    }
    const validation = validateCustomScript(compiled, { keywordNames: [...keywords.keys()] });
    if (!validation.isValid) {
      const { problems } = validation;
      return { isLoaded: false, reason: CustomBuildRefusalReason.INVALID_SCRIPT.value, cardId, problems };
    }
    scripts.set(cardId, resolveCustomKeywords({ script: validation.script, keywords }));
  }
  return { definitions: [...definitions.values()], scripts, keywordScripts };
}
