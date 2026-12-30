import { describe, expect, it } from "vitest";
import { readCardPhrases } from "#api/customCards/suggestion/readCardPhrases";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";

function readPredicates(text: string): unknown[] {
  return readCardPhrases(readClauseTemplate({ text, reminders: new Set() })).map(
    ({ predicates }) => JSON.parse(predicates) as unknown,
  );
}

const tidefolk = { match: "trait", tokens: ["Tidefolk"] };

describe("reading the cards a sentence describes", () => {
  it.each([
    ["Return 1 [Tidefolk] trait card.", { nameOrTrait: [tidefolk] }],
    ["Return 1 Tamer card with the [Tidefolk] trait.", { kind: ["Tamer"], nameOrTrait: [tidefolk] }],
    [
      "Return 1 level 3 or lower Digimon card with the [Tidefolk] trait.",
      { kind: ["Digimon"], levelComparison: { op: "lte", value: 3 }, nameOrTrait: [tidefolk] },
    ],
    ["Return 1 Option card with a use cost of 7.", { kind: ["Option"], playCostOneOf: [7] }],
    ["Return 1 card with a play cost of 5 or less.", { playCostLte: 5 }],
    ["Return 1 red or blue Digimon.", { colors: ["Blue", "Red"], kind: ["Digimon"] }],
    ["Return 1 non-Digi-Egg card.", { kind: ["Digimon", "Option", "Tamer"] }],
    ["Return 1 Digimon with 4000 DP or less.", { dp: { op: "lte", value: 4000 }, kind: ["Digimon"] }],
    [
      "Return 1 card with the [Tidefolk] trait or [Mournmon] in its text.",
      { nameOrTrait: [tidefolk, { match: "text", tokens: ["Mournmon"] }] },
    ],
  ])("reads %s", (text, predicates) => {
    expect(readPredicates(text)).toEqual([predicates]);
  });

  it.each(["Return 1 card.", "Return 1 [Mournmon].", "Suspend this Digimon.", "Return 1 soaked card."])(
    "finds no description to swap in %s",
    (text) => {
      expect(readPredicates(text)).toEqual([]);
    },
  );
});
