import { describe, expect, it } from "vitest";
import { adaptScriptPiece } from "#api/customCards/suggestion/adaptScriptPiece";
import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import type { ClauseObservation } from "#api/customCards/suggestion/LearnedTemplate";
import { learnClauseTemplate } from "#api/customCards/suggestion/learnClauseTemplate";

type ObservationParams = { values: ClauseValue[]; amount: number; count?: number; cardId?: string };

function createObservation({ values, amount, count = 1, cardId = "BT1-001" }: ObservationParams): ClauseObservation {
  return {
    cardId,
    values,
    piece: {
      effects: [
        {
          trigger: "OnPlay",
          actions: [
            {
              kind: "Suspend",
              target: { filter: { controller: "opponent", dp: { op: "lte", value: amount } }, count },
            },
          ],
        },
      ],
    },
  };
}

function adapt(observations: ClauseObservation[], values: ClauseValue[]) {
  return adaptScriptPiece({ template: learnClauseTemplate(observations), values })?.piece;
}

describe("learning which values a player may change", () => {
  it("replaces a number that official cards show in one place", () => {
    const observations = [
      createObservation({ values: [3000], amount: 3000 }),
      createObservation({ values: [5000], amount: 5000 }),
    ];
    expect(adapt(observations, [7000])).toEqual(createObservation({ values: [], amount: 7000 }).piece);
  });

  it("refuses to change a value from a single official wording", () => {
    expect(adapt([createObservation({ values: [3000], amount: 3000 })], [5000])).toBeUndefined();
  });

  it("refuses when an official script changes by something the text does not explain", () => {
    const observations = [
      createObservation({ values: [3000], amount: 3000 }),
      createObservation({ values: [5000], amount: 5000, count: 2 }),
    ];
    expect(adapt(observations, [7000])).toBeUndefined();
  });

  it("refuses to change a value that never changed on official cards", () => {
    const observations = [
      createObservation({ values: [1, 3000], amount: 3000 }),
      createObservation({ values: [1, 5000], amount: 5000 }),
    ];
    expect(adapt(observations, [1, 7000])).toBeDefined();
    expect(adapt(observations, [2, 7000])).toBeUndefined();
  });

  it("refuses different values where official cards always repeat the same one", () => {
    const observations = [
      createObservation({ values: [2, 2], amount: 2 }),
      createObservation({ values: [3, 3], amount: 3 }),
    ];
    expect(adapt(observations, [4, 4])).toBeDefined();
    expect(adapt(observations, [4, 5])).toBeUndefined();
  });

  it("drops a wording when official cards disagree without a majority", () => {
    const observations = [
      createObservation({ values: [3000], amount: 3000 }),
      createObservation({ values: [3000], amount: 4000, cardId: "BT1-002" }),
    ];
    expect(learnClauseTemplate(observations).wordings).toEqual([]);
  });
});
