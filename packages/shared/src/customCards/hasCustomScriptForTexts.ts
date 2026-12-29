import type { SuggestCustomScriptRequest } from "#shared/customCards/CustomScriptSuggestionContracts";
import { CustomTextSection } from "#shared/customCards/CustomTextSection";
import { hasCustomCardEffectText } from "#shared/customCards/hasCustomCardEffectText";
import { hasCustomSentence } from "#shared/customCards/hasCustomSentence";
import type { CompiledCard } from "#shared/effects/ir/card";

type Params = {
  texts: SuggestCustomScriptRequest;
  script: Pick<CompiledCard, "effects" | "printedOnly" | "printedOnlyClauses"> | null;
};

export function hasCustomScriptForTexts({ texts, script }: Params): boolean {
  if (script === null) {
    return !hasCustomCardEffectText(texts);
  }
  return (
    !texts.optionEffectText ||
    script.effects.some(({ trigger }) => trigger === "Main") ||
    script.printedOnlyClauses?.some(
      ({ section, text }) =>
        section === CustomTextSection.OPTION.value &&
        hasCustomSentence({ text: texts.optionEffectText, sentence: text }),
    ) ||
    (script.printedOnly ?? []).some((sentence) => hasCustomSentence({ text: texts.optionEffectText, sentence }))
  );
}
