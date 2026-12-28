import { expect, it, vi } from "vitest";
import { allCards } from "@aegis/shared/cards/registry";
import { compiledEffects, digivolutionRequirementsFor } from "@aegis/shared/effects/data";
import { alignOfficialCard } from "#api/customCards/suggestion/alignOfficialCard";
import { canonicalizeScript } from "#api/customCards/suggestion/canonicalizeScript";
import { findClauseScript } from "#api/customCards/suggestion/findClauseScript";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";

vi.setConfig({ testTimeout: 120_000 });

it("gives every learned official clause back its own effect", async () => {
  const index = await getSuggestionIndex();
  const learnedClauses = new Map<string, number>();
  for (const { wordings } of index.templates.values()) {
    for (const cardId of wordings.flatMap(({ cardIds }) => cardIds)) {
      learnedClauses.set(cardId, (learnedClauses.get(cardId) ?? 0) + 1);
    }
  }
  const sameClauses = new Map<string, number>();
  for (const definition of allCards().filter(({ cardId }) => learnedClauses.has(cardId))) {
    const { cardId } = definition;
    const aligned = alignOfficialCard({
      definition,
      effects: compiledEffects[cardId]?.effects ?? [],
      digivolutionRequirement: digivolutionRequirementsFor(cardId),
    });
    for (const { section, text, piece } of aligned) {
      const found = findClauseScript({ index, section, text });
      if (
        found?.cardIds.includes(cardId) &&
        JSON.stringify(canonicalizeScript(found.piece)) === JSON.stringify(canonicalizeScript(piece))
      ) {
        sameClauses.set(cardId, (sameClauses.get(cardId) ?? 0) + 1);
      }
    }
  }
  const missing = [...learnedClauses].filter(([cardId, count]) => (sameClauses.get(cardId) ?? 0) < count);
  expect(missing).toEqual([]);
  expect([...learnedClauses.values()].reduce((total, count) => total + count, 0)).toBeGreaterThan(10_000);
});
