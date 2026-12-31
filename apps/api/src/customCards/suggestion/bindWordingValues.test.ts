import { beforeAll, describe, expect, it, vi } from "vitest";
import { bindWordingValues } from "#api/customCards/suggestion/bindWordingValues";
import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import type { LearnedWording } from "#api/customCards/suggestion/LearnedTemplate";
import { listSlotContexts } from "#api/customCards/suggestion/listSlotContexts";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

vi.setConfig({ hookTimeout: 120_000 });

let index: SuggestionIndex;

beforeAll(async () => {
  index = await getSuggestionIndex();
});

type BindParams = { templateKey: string; source: LearnedWording; slot: number; value: ClauseValue };

function listPaths({ templateKey, source, slot, value }: BindParams): string[] | undefined {
  const values = source.values.map((printed, position) => (position === slot ? value : printed));
  const contexts = listSlotContexts(templateKey);
  const bindings = bindWordingValues({ source, values, contexts, meanings: index.slotMeanings });
  return bindings?.filter((binding) => binding.slot === slot).map(({ path }) => path);
}

describe("finding where one official card holds a printed value", () => {
  it("never leaves the places that several official cards prove", () => {
    let answered = 0;
    const strays: string[] = [];
    for (const [templateKey, { wordings, bindings = [] }] of index.templates) {
      for (const source of wordings) {
        for (const slot of new Set(bindings.map((binding) => binding.slot))) {
          const value = typeof source.values[slot] === "number" ? 77 : "Tidefolk";
          const paths = listPaths({ templateKey, source, slot, value });
          const proven = new Set(bindings.filter((binding) => binding.slot === slot).map(({ path }) => path));
          answered += paths === undefined ? 0 : 1;
          if (paths?.length === 0 || paths?.some((path) => !proven.has(path))) {
            strays.push(`${source.cardIds[0]} ${templateKey}`);
          }
        }
      }
    }
    expect(answered).toBeGreaterThan(1_500);
    expect(strays).toEqual([]);
  });

  it("refuses a number the official script does not hold", () => {
    const templateKey = "card:[on play]activate # of this digimon's effects";
    const source: LearnedWording = {
      values: [1],
      cardIds: ["BT1-001"],
      piece: {
        effects: [
          {
            trigger: "OnPlay",
            actions: [{ kind: "Unsuspend", target: { filter: { isSelfRef: true }, count: 1, isSelf: true } }],
          },
        ],
      },
    };
    expect(listPaths({ templateKey, source, slot: 0, value: 2 })).toBeUndefined();
  });
});
