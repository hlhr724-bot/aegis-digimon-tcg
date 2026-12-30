import type { SentenceRow } from "@/customCards/editor/effects/getSentenceRows";

export function isSentenceCovered({
  clause,
  effectIndexes,
  isUnderstood,
  isUnfinished,
  isPrintedOnly,
  missingDetails,
}: SentenceRow): boolean {
  if (isUnfinished || missingDetails) {
    return false;
  }
  return isPrintedOnly || effectIndexes.length > 0 || (isUnderstood && clause.effectCount === 0);
}
