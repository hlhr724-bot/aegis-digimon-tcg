import { learnAgreedTemplate } from "#api/customCards/suggestion/learnAgreedTemplate";
import type { ClauseObservation, LearnedTemplate } from "#api/customCards/suggestion/LearnedTemplate";
import { suggestionLimits } from "#api/customCards/suggestion/suggestionLimits";

export function learnSentencePart(observations: readonly ClauseObservation[]): LearnedTemplate | undefined {
  return learnAgreedTemplate({
    observations,
    sourcesMin: suggestionLimits.partSourcesMin,
    agreementMin: suggestionLimits.partAgreementMin,
  });
}
