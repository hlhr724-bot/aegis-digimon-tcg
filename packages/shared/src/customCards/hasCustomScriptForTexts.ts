import type { SuggestCustomScriptRequest } from "#shared/customCards/CustomScriptSuggestionContracts";
import { hasCustomCardEffectText } from "#shared/customCards/hasCustomCardEffectText";
import { hasCustomSentence } from "#shared/customCards/hasCustomSentence";
import type { CompiledCard } from "#shared/effects/ir/card";

type Params = { texts: SuggestCustomScriptRequest; script: Pick<CompiledCard, "effects" | "printedOnly"> | null };

export function hasCustomScriptForTexts({ texts, script }: Params): boolean {
  if (script === null) {
    return !hasCustomCardEffectText(texts);
  }
  return (
    !texts.optionEffectText ||
    script.effects.some(({ trigger }) => trigger === "Main") ||
    (script.printedOnly ?? []).some((sentence) => hasCustomSentence({ text: texts.optionEffectText, sentence }))
  );
}
