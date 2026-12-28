import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { getSentenceRows } from "@/customCards/editor/effects/getSentenceRows";
import { hasScriptBehavior } from "@/customCards/editor/effects/hasScriptBehavior";
import { isSentenceCovered } from "@/customCards/editor/effects/isSentenceCovered";
import { SuggestionStatus } from "@/customCards/editor/effects/SuggestionStatus";
import type { UsedScriptSuggestion } from "@/customCards/editor/effects/useScriptSuggestion";
import type { TranslationKey } from "@/i18n/translationTypes";

type Params = { script?: CompiledCard; usedSuggestion: UsedScriptSuggestion };
type ConfirmationBlocker = { reasonKey: TranslationKey; left: number };

export function getConfirmationBlocker({ script, usedSuggestion }: Params): ConfirmationBlocker | undefined {
  const { suggestion, status } = usedSuggestion;
  if (status !== SuggestionStatus.READY.value) {
    return { reasonKey: "customCards.editor.confirm.needsReading", left: 0 };
  }
  const left = getSentenceRows({ suggestion, script })
    .flatMap(({ rows }) => rows)
    .filter((row) => !isSentenceCovered(row)).length;
  if (left > 0) {
    return {
      reasonKey: left === 1 ? "customCards.editor.confirm.oneMissing" : "customCards.editor.confirm.manyMissing",
      left,
    };
  }
  return script && hasScriptBehavior(script) ? undefined : { reasonKey: "customCards.editor.confirm.nothing", left: 0 };
}
