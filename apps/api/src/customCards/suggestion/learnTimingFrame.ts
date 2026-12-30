import { addToGroup } from "#api/customCards/suggestion/addToGroup";
import { canonicalizeScript } from "#api/customCards/suggestion/canonicalizeScript";
import { getEffectFrame } from "#api/customCards/suggestion/getEffectFrame";
import { getTimingGroup } from "#api/customCards/suggestion/getTimingGroup";
import type { LearnedWording } from "#api/customCards/suggestion/LearnedTemplate";
import { suggestionLimits } from "#api/customCards/suggestion/suggestionLimits";
import type { EffectFrame, TimingFrame } from "#api/customCards/suggestion/TimingFrame";

export function learnTimingFrame(wordings: readonly LearnedWording[]): TimingFrame | undefined {
  const groups = new Map<string, EffectFrame[][]>();
  for (const { piece } of wordings) {
    const effects = piece.effects.map(getEffectFrame);
    addToGroup({ groups, key: JSON.stringify(canonicalizeScript(effects)), item: effects });
  }
  const agreeing = [...groups.values()].find((frames) => frames.length * 2 > wordings.length) ?? [];
  const [effects] = agreeing;
  const group = effects && getTimingGroup(effects);
  if (effects === undefined || group === undefined || agreeing.length < suggestionLimits.timingWordingsMin) {
    return undefined;
  }
  return { group, effects };
}
