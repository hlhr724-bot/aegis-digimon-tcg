import { expect, it, vi } from "vitest";
import { allCards } from "@aegis/shared/cards/registry";
import { compiledEffects, digivolutionRequirementsFor } from "@aegis/shared/effects/data";
import { adaptScriptPiece } from "#api/customCards/suggestion/adaptScriptPiece";
import { alignProvenClauses } from "#api/customCards/suggestion/alignProvenClauses";
import { canonicalizeScript } from "#api/customCards/suggestion/canonicalizeScript";
import { findClauseScript } from "#api/customCards/suggestion/findClauseScript";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import { learnClauseTemplate } from "#api/customCards/suggestion/learnClauseTemplate";
import type { LearnedWording } from "#api/customCards/suggestion/LearnedTemplate";
import { restateEffect } from "#api/customCards/suggestion/restateEffect";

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
    const aligned = alignProvenClauses({
      definition,
      effects: (compiledEffects[cardId]?.effects ?? []).map((effect) => restateEffect({ effect, definition })),
      digivolutionRequirement: digivolutionRequirementsFor(cardId),
      reminders: index.reminders,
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

it.each([
  { change: "name", appliedMin: 100 },
  { change: "number", appliedMin: 80 },
  { change: "known values only", appliedMin: 130 },
])("adapts official wordings to another official sentence: $change", async ({ change, appliedMin }) => {
  const { templates } = await getSuggestionIndex();
  const results = [...templates.values()].flatMap(({ wordings }) =>
    wordings.flatMap((hidden) => {
      const others = wordings.filter((wording) => wording !== hidden);
      if (others.length === 0 || getValueChange({ hidden, others }) !== change) {
        return [];
      }
      const observations = others.map(({ values, piece, cardIds: [cardId = ""] }) => ({ cardId, values, piece }));
      const adapted = adaptScriptPiece({ template: learnClauseTemplate(observations), values: hidden.values });
      return adapted === undefined ? [] : [formatRules(adapted.piece) === formatRules(hidden.piece)];
    }),
  );
  expect(results.length).toBeGreaterThan(appliedMin);
  expect(results.filter((isExact) => isExact).length / results.length).toBeGreaterThanOrEqual(0.95);
});

type ValueChangeParams = { hidden: LearnedWording; others: readonly LearnedWording[] };

function getValueChange({ hidden, others }: ValueChangeParams): string {
  const newValues = hidden.values.filter(
    (value, slot) => !others.some(({ values }) => hasSameClauseValue(values[slot], value)),
  );
  if (newValues.some((value) => typeof value === "string")) {
    return "name";
  }
  return newValues.length > 0 ? "number" : "known values only";
}

function formatRules(piece: unknown): string {
  return JSON.stringify(canonicalizeScript(piece));
}
