import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { formatCustomKeywordText } from "@aegis/shared/customCards/formatCustomKeywordText";
import { formatCustomKeywordToken } from "@aegis/shared/customCards/formatCustomKeywordToken";
import { isCustomKeywordId } from "@aegis/shared/customCards/isCustomKeywordId";
import { isCustomKeywordName } from "@aegis/shared/customCards/isCustomKeywordName";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { CustomBuildRefusal } from "#api/engine/customCards/CustomBuildAcquisition";
import { CustomBuildRefusalReason } from "#api/engine/customCards/CustomBuildRefusalReason";
import type { ResolvedCustomKeyword } from "#api/engine/customCards/resolveCustomReferences";

export interface CheckedCustomKeywords {
  keywords: Map<string, ResolvedCustomKeyword>;
  keywordScripts: Map<string, CompiledCard>;
}

export function checkCustomKeywords(customBuild: CustomBuildPayload): CheckedCustomKeywords | CustomBuildRefusal {
  const reason = CustomBuildRefusalReason.INVALID_KEYWORD.value;
  const keywords = new Map<string, ResolvedCustomKeyword>();
  const keywordScripts = new Map<string, CompiledCard>();
  for (const { keywordId, name, reminder, effects } of customBuild.keywords ?? []) {
    if (!isCustomKeywordId(keywordId) || !isCustomKeywordName(name) || keywords.has(name)) {
      return { isLoaded: false, reason };
    }
    const validation = validateCustomScript({ effects }, { isKeywordBody: true });
    if (!validation.isValid) {
      return { isLoaded: false, reason, problems: validation.problems };
    }
    const token = formatCustomKeywordToken({ customBuild, keywordId });
    const text = formatCustomKeywordText({ name, reminder });
    keywords.set(name, { token, text });
    keywordScripts.set(token, {
      ...validation.script,
      effects: validation.script.effects.map((effect) => ({ ...effect, description: effect.description ?? text })),
    });
  }
  return { keywords, keywordScripts };
}
