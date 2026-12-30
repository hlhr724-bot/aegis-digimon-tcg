import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { hasCustomScriptForTexts } from "@aegis/shared/customCards/hasCustomScriptForTexts";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";
import { getSentenceRows } from "@/customCards/editor/effects/getSentenceRows";
import { getUnreadTextKey } from "@/customCards/editor/effects/getUnreadTextKey";
import { hasScriptBehavior } from "@/customCards/editor/effects/hasScriptBehavior";
import { isSentenceCovered } from "@/customCards/editor/effects/isSentenceCovered";
import { needsNoEffect } from "@/customCards/editor/effects/needsNoEffect";
import { SuggestionStatus } from "@/customCards/editor/effects/SuggestionStatus";
import type { UsedScriptSuggestion } from "@/customCards/editor/effects/useScriptSuggestion";
import type { TranslationKey } from "@/i18n/translationTypes";

type Params = { facts: CustomCardFacts; script?: CompiledCard; usedSuggestion: UsedScriptSuggestion };
export type ConfirmationBlocker = { reasonKey: TranslationKey; left: number };

export function getConfirmationBlocker({ facts, script, usedSuggestion }: Params): ConfirmationBlocker | undefined {
  const { suggestion, status } = usedSuggestion;
  if (status !== SuggestionStatus.READY.value) {
    return { reasonKey: getUnreadTextKey(status), left: 0 };
  }
  const rows = getSentenceRows({ suggestion, script, isDual: isDualDraft(facts) }).flatMap((section) => section.rows);
  const left = rows.filter((row) => !isSentenceCovered(row)).length;
  if (left > 0) {
    return {
      reasonKey: left === 1 ? "customCards.editor.confirm.oneMissing" : "customCards.editor.confirm.manyMissing",
      left,
    };
  }
  const isComplete =
    script && (hasScriptBehavior(script) || needsNoEffect(rows)) && hasCustomScriptForTexts({ texts: facts, script });
  return isComplete ? undefined : { reasonKey: "customCards.editor.confirm.nothing", left: 0 };
}
