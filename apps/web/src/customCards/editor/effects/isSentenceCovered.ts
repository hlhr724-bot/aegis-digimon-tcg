import type { SentenceRow } from "@/customCards/editor/effects/getSentenceRows";

export function isSentenceCovered({ clause, effectIndexes, isUnderstood, isUnfinished }: SentenceRow): boolean {
  return !isUnfinished && (effectIndexes.length > 0 || (isUnderstood && clause.effectCount === 0));
}
