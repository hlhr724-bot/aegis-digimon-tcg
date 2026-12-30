import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import { canonicalizeScript } from "#api/customCards/suggestion/canonicalizeScript";
import { collectTimedParts } from "#api/customCards/suggestion/collectTimedParts";
import { findAssembledScript } from "#api/customCards/suggestion/findAssembledScript";
import { getCardPredicates } from "#api/customCards/suggestion/getCardPredicates";
import { getSentencePartKey } from "#api/customCards/suggestion/getSentencePartKey";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import { groupBy } from "#api/customCards/suggestion/groupBy";
import type { ClauseObservation, LearnedTemplate, LearnedWording } from "#api/customCards/suggestion/LearnedTemplate";
import { learnSentencePart } from "#api/customCards/suggestion/learnSentencePart";
import { printClauseTemplate } from "#api/customCards/suggestion/printClauseTemplate";
import { readPartWordings } from "#api/customCards/suggestion/readPartWordings";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";
import { splitTemplateKey } from "#api/customCards/suggestion/splitTemplateKey";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import { unifyScriptForms } from "#api/customCards/suggestion/unifyScriptForms";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

type Sentence = { section: CustomTextSection; text: string; body: string; keys: Set<string>; wording: LearnedWording };
type RoundTrip = { isWholeBody: boolean; isExact: boolean };

let roundTrips: RoundTrip[];

beforeAll(async () => {
  const index = await getSuggestionIndex();
  const sentences = listSentences(index.templates);
  const observations = new Map<string, ClauseObservation[]>();
  for (const [templateKey, { wordings }] of index.templates) {
    collectTimedParts({ ...index, groups: observations, templateKey, wordings });
  }

  roundTrips = groupBy(sentences, ({ body }) => body).flatMap((sameBody) => {
    const hiddenCards = new Set(sameBody.flatMap(({ wording }) => wording.cardIds));
    const learned = new Map<string, LearnedTemplate | undefined>();
    const getPart = (key: string): LearnedTemplate | undefined => {
      if (!learned.has(key)) {
        const visible = observations.get(key)?.filter(({ cardId }) => !hiddenCards.has(cardId));
        learned.set(key, visible && learnSentencePart(visible));
      }
      return learned.get(key);
    };
    return sameBody.flatMap(({ section, text, keys, wording }): RoundTrip[] => {
      const rebuild = (get: (key: string) => LearnedTemplate | undefined) =>
        findAssembledScript({
          index: { ...index, sentenceParts: { get } as SuggestionIndex["sentenceParts"] },
          section,
          text,
        });
      const found = rebuild(getPart);
      return found === undefined || !validateCustomScript({ effects: found.piece.effects }).isValid
        ? []
        : [
            {
              isWholeBody: rebuild((key) => (keys.has(key) ? getPart(key) : undefined)) !== undefined,
              isExact: formatRules(found.piece.effects) === formatRules(wording.piece.effects),
            },
          ];
    });
  });
});

function listSentences(templates: SuggestionIndex["templates"]): Sentence[] {
  return [...templates].flatMap(([templateKey, { wordings }]) => {
    const { timing, hasLabels, body } = splitTemplateKey(templateKey);
    const section =
      Object.values(CustomTextSection).find(({ value }) => timing.startsWith(`${value}:`))?.value ??
      CustomTextSection.EFFECT.value;
    return hasLabels
      ? wordings
          .filter(({ piece }) => piece.effects.length > 0)
          .map((wording) => {
            const clause = { template: body, values: [...wording.values] };
            return {
              section,
              text: printClauseTemplate({ ...clause, template: templateKey.slice(templateKey.indexOf(":") + 1) }),
              body: printClauseTemplate(clause).toLowerCase(),
              keys: new Set(
                [SentencePart.ACTION.value, SentencePart.CONTINUOUS_ACTION.value].flatMap((part) =>
                  readPartWordings({ part, clause }).map(({ template }) => getSentencePartKey({ part, template })),
                ),
              ),
              wording,
            };
          })
      : [];
  });
}

function formatRules(effects: readonly unknown[]): string {
  return JSON.stringify(canonicalizeScript(unifyPredicates(canonicalizeScript(unifyScriptForms(effects)))));
}

function unifyPredicates(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(unifyPredicates);
  }
  if (typeof value !== "object" || value === null) {
    return value;
  }
  const isRule = "kind" in value && typeof value.kind === "string";
  const { predicates, others } = isRule ? { predicates: "{}", others: value } : getCardPredicates(value as Filter);
  return {
    ...Object.fromEntries(Object.entries(others).map(([key, child]) => [key, unifyPredicates(child)])),
    ...(predicates !== "{}" && { cards: predicates.toLowerCase() }),
  };
}

function getExactShare(results: readonly RoundTrip[]): number {
  return results.filter(({ isExact }) => isExact).length / results.length;
}

describe("rebuilding official sentences from the parts of other official cards", () => {
  it("compares the rules of a script, not its spelling", () => {
    const deletes = (filter: object) => formatRules([{ actions: [{ kind: "Delete", target: { filter, count: 1 } }] }]);
    expect(deletes({ traits: ["Tidefolk"] })).toBe(
      deletes({ nameOrTrait: [{ tokens: ["Tidefolk"], match: "trait" }] }),
    );
    expect(deletes({ traits: ["Tidefolk"] })).not.toBe(deletes({ traits: ["Mournmon"] }));
    expect(deletes({ levels: [4] })).not.toBe(deletes({ levels: [5] }));
  });

  it("gives a known sentence with other cards in it the script official cards use", () => {
    const results = roundTrips.filter(({ isWholeBody }) => isWholeBody);
    expect(results.length).toBeGreaterThan(700);
    expect(getExactShare(results)).toBeGreaterThanOrEqual(0.95);
  });

  it("gives a new combination of known parts the script official cards use", () => {
    const results = roundTrips.filter(({ isWholeBody }) => !isWholeBody);
    expect(results.length).toBeGreaterThan(400);
    expect(getExactShare(results)).toBeGreaterThanOrEqual(0.95);
  });
});
