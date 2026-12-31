import type { SlotMeanings } from "#api/customCards/suggestion/SlotMeaning";
import { suggestionLimits } from "#api/customCards/suggestion/suggestionLimits";

type Params = { contexts: readonly string[]; candidates: ReadonlySet<string>; meanings: SlotMeanings };

export function findSlotMeaning({ contexts, candidates, meanings }: Params): string | undefined {
  for (const context of contexts) {
    const counts = [...(meanings.get(context) ?? [])];
    const possible = counts
      .filter(([meaning]) => candidates.has(meaning))
      .sort(([, first], [, second]) => second - first);
    const [best] = possible;
    const agreeing = possible.reduce((total, [, count]) => total + count, 0);
    if (
      best !== undefined &&
      agreeing >= suggestionLimits.partSourcesMin &&
      best[1] / agreeing >= suggestionLimits.partAgreementMin
    ) {
      return best[0];
    }
  }
  return undefined;
}
