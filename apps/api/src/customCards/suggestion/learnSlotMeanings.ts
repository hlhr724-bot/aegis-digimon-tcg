import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import type { LearnedTemplate } from "#api/customCards/suggestion/LearnedTemplate";
import { listMeaningfulLeaves } from "#api/customCards/suggestion/listMeaningfulLeaves";
import { listSlotContexts } from "#api/customCards/suggestion/listSlotContexts";

type Params = {
  templateKey: string;
  wordings: LearnedTemplate["wordings"];
  meanings: Map<string, Map<string, number>>;
};

export function learnSlotMeanings({ templateKey, wordings, meanings }: Params): void {
  const slotContexts = listSlotContexts(templateKey);
  for (const { values, piece } of wordings) {
    const leaves = listMeaningfulLeaves(piece);
    for (const [slot, value] of values.entries()) {
      const isRepeated = values.some((other, otherSlot) => otherSlot !== slot && hasSameClauseValue(other, value));
      const found = leaves.filter((leaf) => hasSameClauseValue(leaf.value, value));
      if (isRepeated) {
        continue;
      }
      for (const key of ["meaning", "actionMeaning"] as const) {
        const [meaning, ...others] = new Set(found.map((leaf) => leaf[key]));
        if (meaning === undefined || others.length > 0) {
          continue;
        }
        for (const context of slotContexts[slot] ?? []) {
          const counts = meanings.get(context) ?? new Map<string, number>();
          meanings.set(context, counts.set(meaning, (counts.get(meaning) ?? 0) + 1));
        }
      }
    }
  }
}
