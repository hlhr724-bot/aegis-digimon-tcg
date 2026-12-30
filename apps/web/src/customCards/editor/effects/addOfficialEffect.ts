import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { isFaceUpSecuritySentence } from "@aegis/shared/customCards/isFaceUpSecuritySentence";
import { customScriptLimits } from "@aegis/shared/customCards/script/customScriptLimits";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import { validateCustomScriptText } from "@aegis/shared/customCards/script/validateCustomScriptText";
import type { CardEffect, CompiledCard } from "@aegis/shared/effects/ir/card";
import { getEffectSection } from "@/customCards/editor/effects/getEffectSection";
import { isMainSecuritySentence } from "@/customCards/editor/effects/isMainSecuritySentence";

type Params = {
  script: CompiledCard;
  officialScript: string;
  section: CustomTextSection;
  sentence: string;
  isDual: boolean;
};

const USE_LIMIT_KEYS: ReadonlySet<string> = new Set(["sharedUseKey", "oncePerTurnKey"]);

function separateUseLimits({ effects, suffix }: { effects: readonly CardEffect[]; suffix: number }): CardEffect[] {
  return JSON.parse(JSON.stringify(effects), (key: string, value: unknown) =>
    USE_LIMIT_KEYS.has(key) ? `${String(value)}-${suffix}` : value,
  ) as CardEffect[];
}

export function addOfficialEffect({
  script,
  officialScript,
  section,
  sentence,
  isDual,
}: Params): CompiledCard | undefined {
  const official = validateCustomScriptText(officialScript);
  const isSecurityInMainText = isMainSecuritySentence({ section, text: sentence });
  const isFaceUpInSecurityText = section === CustomTextSection.SECURITY.value && isFaceUpSecuritySentence(sentence);
  if (
    !official.isValid ||
    official.script.effects.some(
      (effect) => getEffectSection({ effect, isDual, isSecurityInMainText, isFaceUpInSecurityText }) !== section,
    )
  ) {
    return undefined;
  }
  const isStorable = sentence.length <= customScriptLimits.proseMaxLength;
  const effects = separateUseLimits({ effects: official.script.effects, suffix: script.effects.length + 1 }).map(
    ({ description: _, ...effect }) => ({ ...effect, ...(isStorable && { description: sentence }) }),
  );
  const validation = validateCustomScript({
    ...official.script,
    ...script,
    effects: [...script.effects, ...effects],
  });
  return validation.isValid ? validation.script : undefined;
}
