import { beforeAll, describe, expect, it, vi } from "vitest";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import { recolorPiece } from "#api/customCards/suggestion/recolorPiece";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { suggestScript } from "#api/customCards/suggestion/suggestScript";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

let index: SuggestionIndex;

beforeAll(async () => {
  index = await getSuggestionIndex();
});

async function suggest(effectText: string) {
  const { script, isComplete, clauses } = await suggestScript({ index, request: { effectText } });
  const { effects = [], ...rules } = (JSON.parse(script ?? "{}") as Partial<ScriptPiece>) ?? {};
  return {
    isComplete,
    matches: clauses.map(({ match }) => match),
    actions: effects.flatMap((effect) => effect.actions),
    rules,
  };
}

describe("changing the colors of an official text", () => {
  it.each(["white", "purple"])("treats the Digimon as %s, which no official card prints", async (color) => {
    const { isComplete, matches, actions } = await suggest(`[Your Turn] This Digimon is also treated as ${color}.`);
    expect(isComplete).toBe(true);
    expect(matches).toEqual(["adapted"]);
    expect(actions).toMatchObject([
      { kind: "GrantStatic", grant: "color", tokens: [`${color.charAt(0).toUpperCase()}${color.slice(1)}`] },
    ]);
  });

  it("gives each printed color to its own part when the official card repeats one color", async () => {
    const { isComplete, actions } = await suggest(
      "You may digivolve this card from your hand onto one of your green Tamers as if the Tamer is a level 3 black Digimon.",
    );
    expect(isComplete).toBe(true);
    expect(actions).toMatchObject([
      {
        kind: "Digivolve",
        target: { filter: { kind: ["Tamer"], colors: ["Green"] } },
        virtualBase: { level: 3, colors: ["Black"] },
      },
    ]);
  });

  it("keeps the colors of alternatives apart", async () => {
    const { isComplete, actions } = await suggest(
      "[On Play] Return 1 red Digimon card or yellow Option card from your trash to your hand.",
    );
    expect(isComplete).toBe(true);
    expect(actions).toMatchObject([
      {
        kind: "Return",
        target: {
          filter: {
            or: [
              { kind: ["Digimon"], colors: ["Red"] },
              { kind: ["Option"], colors: ["Yellow"] },
            ],
          },
        },
      },
    ]);
  });

  it.each([
    ["black", true],
    ["blue", false],
  ])("reads a Decoy for black Digimon only when its reminder says %s", async (color, isComplete) => {
    const suggestion = await suggest(
      `＜Decoy (Black)＞ (When one of your other ${color} Digimon would be deleted by an opponent's effect, you may delete this Digimon to prevent that deletion.)`,
    );
    expect(suggestion.isComplete).toBe(isComplete);
  });
});

describe("recoloring an official script", () => {
  const createPiece = (colors: [string, string]) =>
    ({
      effects: [
        {
          trigger: "OnPlay",
          actions: colors.map((color) => ({
            kind: "Draw",
            controller: "mine",
            amount: 1,
            condition: { kind: "youHave", filter: { colors: [color] } },
          })),
        },
      ],
    }) as unknown as ScriptPiece;

  it("follows the printed order when one color becomes two", () => {
    expect(
      recolorPiece({
        piece: createPiece(["Red", "Red"]),
        official: "a red digimon and a red tamer",
        printed: "a blue digimon and a white tamer",
      }),
    ).toEqual(createPiece(["Blue", "White"]));
  });

  it("refuses when the script does not write every printed color", () => {
    expect(
      recolorPiece({
        piece: createPiece(["Red", "Red"]),
        official: "a red digimon, a red tamer and a red option",
        printed: "a blue digimon, a white tamer and a green option",
      }),
    ).toBeUndefined();
  });
});
