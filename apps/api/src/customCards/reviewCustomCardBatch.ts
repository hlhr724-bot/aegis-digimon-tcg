import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomCardFactsProblemCode } from "@aegis/shared/customCards/CustomCardFactsProblemCode";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { reviewCustomCard } from "#api/customCards/reviewCustomCard";

export function reviewCustomCardBatch(cards: readonly unknown[]): CustomCardFacts[] {
  return cards.map((facts, index) => {
    try {
      return reviewCustomCard({ facts, script: null }).facts;
    } catch (error) {
      if (!(error instanceof CustomCardsFailure)) {
        throw error;
      }
      const problems = error.problems ?? [{ path: [], code: CustomCardFactsProblemCode.INVALID_VALUE.value }];
      throw new CustomCardsFailure(
        error.code,
        problems.map(({ path, code }) => ({ path: ["cards", index, ...path], code })),
      );
    }
  });
}
