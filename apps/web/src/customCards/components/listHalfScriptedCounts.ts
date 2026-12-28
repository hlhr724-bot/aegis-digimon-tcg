import type { HalfScriptedSentences } from "@aegis/shared/customCards/HalfScriptedSentences";
import type { TranslationKey } from "@/i18n/translationTypes";

export type HalfScriptedCount = { labelKey: TranslationKey; count: number };

export function listHalfScriptedCounts({
  byHand = [],
  printedOnly = [],
}: HalfScriptedSentences = {}): HalfScriptedCount[] {
  const counts: HalfScriptedCount[] = [
    { labelKey: "customCards.mode.byHandCount", count: byHand.length },
    { labelKey: "customCards.mode.printedOnlyCount", count: printedOnly.length },
  ];
  return counts.filter(({ count }) => count > 0);
}
