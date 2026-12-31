import { getEffectBody } from "#api/customCards/suggestion/getEffectBody";
import { learnAgreedTemplate } from "#api/customCards/suggestion/learnAgreedTemplate";
import type { LearnedTemplate, LearnedWording } from "#api/customCards/suggestion/LearnedTemplate";
import { suggestionLimits } from "#api/customCards/suggestion/suggestionLimits";
import type { TimingFrame } from "#api/customCards/suggestion/TimingFrame";

export type TimedWording = { frame: TimingFrame; wording: LearnedWording };

export function learnBodyTemplate(timedWordings: readonly TimedWording[]): LearnedTemplate | undefined {
  return learnAgreedTemplate({
    observations: timedWordings.flatMap(({ frame, wording }) => {
      const actions = getEffectBody({ frame, piece: wording.piece });
      const [cardId] = wording.cardIds;
      return actions === undefined || cardId === undefined
        ? []
        : [
            {
              cardId,
              values: wording.values,
              piece: { effects: [{ trigger: "Static" as const, actions }] },
              ...(wording.derived && { derived: wording.derived }),
            },
          ];
    }),
    sourcesMin: suggestionLimits.bodySourcesMin,
    agreementMin: suggestionLimits.bodyAgreementMin,
  });
}
