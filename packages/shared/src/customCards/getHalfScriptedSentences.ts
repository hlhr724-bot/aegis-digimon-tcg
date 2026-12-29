import type { SuggestCustomScriptRequest } from "#shared/customCards/CustomScriptSuggestionContracts";
import { CustomTextSection } from "#shared/customCards/CustomTextSection";
import type { HalfScriptedSentences } from "#shared/customCards/HalfScriptedSentences";
import { hasCustomSentence } from "#shared/customCards/hasCustomSentence";
import type { CompiledCard } from "#shared/effects/ir/card";

type Params = {
  texts: SuggestCustomScriptRequest;
  script: Pick<CompiledCard, "printedOnly"> | null | undefined;
};

export function getHalfScriptedSentences({ texts, script }: Params): HalfScriptedSentences {
  const isPrinted = (sentence: string) =>
    Object.values(CustomTextSection).some(({ textKey }) => hasCustomSentence({ text: texts[textKey], sentence }));
  const printedOnly = [...new Set(script?.printedOnly?.filter(isPrinted))];
  return printedOnly.length > 0 ? { printedOnly } : {};
}
