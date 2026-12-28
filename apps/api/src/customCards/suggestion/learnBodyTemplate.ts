import { addToGroup } from "#api/customCards/suggestion/addToGroup";
import { getEffectBody } from "#api/customCards/suggestion/getEffectBody";
import { getScriptShape } from "#api/customCards/suggestion/getScriptShape";
import { learnClauseTemplate } from "#api/customCards/suggestion/learnClauseTemplate";
import type { ClauseObservation, LearnedTemplate, LearnedWording } from "#api/customCards/suggestion/LearnedTemplate";
import { listScriptRules } from "#api/customCards/suggestion/listScriptRules";
import { suggestionLimits } from "#api/customCards/suggestion/suggestionLimits";
import type { TimingFrame } from "#api/customCards/suggestion/TimingFrame";

export type TimedWording = { frame: TimingFrame; wording: LearnedWording };

export function learnBodyTemplate(timedWordings: readonly TimedWording[]): LearnedTemplate | undefined {
  const groups = new Map<string, ClauseObservation[]>();
  let observationCount = 0;
  for (const { frame, wording } of timedWordings) {
    const actions = getEffectBody({ frame, piece: wording.piece });
    const [cardId] = wording.cardIds;
    if (actions !== undefined && cardId !== undefined) {
      const piece = { effects: [{ trigger: "Static" as const, actions }] };
      addToGroup({
        groups,
        key: getScriptShape(listScriptRules(piece)),
        item: { cardId, values: wording.values, piece },
      });
      observationCount += 1;
    }
  }
  const agreeing = [...groups.values()].find(
    ({ length }) => length >= observationCount * suggestionLimits.bodyAgreementMin,
  );
  return agreeing === undefined || agreeing.length < suggestionLimits.bodySourcesMin
    ? undefined
    : learnClauseTemplate(agreeing);
}
