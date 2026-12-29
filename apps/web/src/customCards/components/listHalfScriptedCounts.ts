import type { HalfScriptedSentences } from "@aegis/shared/customCards/HalfScriptedSentences";
import type { TranslationKey } from "@/i18n/translationTypes";

export type HalfScriptedCount = { labelKey: TranslationKey; count: number };

export function listHalfScriptedCounts({ printedOnly = [] }: HalfScriptedSentences = {}): HalfScriptedCount[] {
  return printedOnly.length > 0 ? [{ labelKey: "customCards.mode.printedOnlyCount", count: printedOnly.length }] : [];
}
