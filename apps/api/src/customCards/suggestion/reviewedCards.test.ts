import type { CardDefinition } from "@aegis/shared/cards/types";
import { requireCardDefinition } from "@aegis/shared/cards/registry";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import { describe, expect, it } from "vitest";
import { findReviewedClause } from "#api/customCards/suggestion/findReviewedClause";
import { reviewedClauses } from "#api/customCards/suggestion/reviewedClauses";
import { reviewedDerivedRules } from "#api/customCards/suggestion/reviewedDerivedRules";
import { reviewedEvidenceGaps } from "#api/customCards/suggestion/reviewedEvidenceGaps";
import { splitCardText } from "#api/customCards/suggestion/splitCardText";

const reviewed = [reviewedClauses, reviewedDerivedRules].flatMap((byCard) =>
  Object.entries<readonly { start: string }[]>(byCard).flatMap(([cardId, clauses]) =>
    clauses.map((clause) => ({ cardId, clause, start: clause.start })),
  ),
);

function listPrintedClauses(card: CardDefinition): string[] {
  return [
    card.effectText,
    card.inheritedEffectText,
    card.securityEffectText,
    card.optionEffect,
    card.linkEffect,
  ].flatMap((text = "") => splitCardText(text).map((clause) => clause.text));
}

describe("official cards whose text was read by hand", () => {
  it.each(reviewed)("$cardId still prints: $start", ({ cardId, clause }) => {
    const found = listPrintedClauses(requireCardDefinition(cardId)).filter((text) =>
      findReviewedClause({ reviewed: [clause], text }),
    );
    expect(found.length).toBeGreaterThan(0);
  });

  it("writes only scripts that a custom card may use", () => {
    const invalid = Object.entries(reviewedClauses).flatMap(([cardId, clauses]) =>
      clauses.flatMap((clause) => ("piece" in clause && !validateCustomScript(clause.piece).isValid ? [cardId] : [])),
    );
    expect(invalid).toEqual([]);
  });

  it("names only cards that exist", () => {
    for (const cardId of Object.keys(reviewedEvidenceGaps)) {
      expect(requireCardDefinition(cardId).cardId).toBe(cardId);
    }
  });
});
