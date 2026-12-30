import type { SentenceRow } from "@/customCards/editor/effects/getSentenceRows";
import { isSentenceCovered } from "@/customCards/editor/effects/isSentenceCovered";

export function needsNoEffect(rows: readonly SentenceRow[]): boolean {
  return rows.length > 0 && rows.every((row) => row.effectIndexes.length === 0 && isSentenceCovered(row));
}
