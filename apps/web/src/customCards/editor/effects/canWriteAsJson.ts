import type { SentenceRow } from "@/customCards/editor/effects/getSentenceRows";
import { isSentenceCovered } from "@/customCards/editor/effects/isSentenceCovered";

const LINK_LINE = /^\s*\[Link\]/i;

export function canWriteAsJson(row: SentenceRow): boolean {
  return (
    !row.isUnderstood &&
    !row.isUnfinished &&
    !isSentenceCovered(row) &&
    !row.clause.digivolutionCostRange &&
    !LINK_LINE.test(row.clause.text)
  );
}
