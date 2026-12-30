import { beforeAll, describe, expect, it, vi } from "vitest";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import { suggestScript } from "#api/customCards/suggestion/suggestScript";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

const draw = { kind: "Draw", controller: "mine", amount: 1 };
const memory = { kind: "GainMemory", amount: 1 };
let index: SuggestionIndex;

beforeAll(async () => {
  index = await getSuggestionIndex();
});

async function read(effectText: string) {
  const { script, isComplete } = await suggestScript({
    index,
    request: { effectText },
    rules: { isKeywordBody: true },
  });
  return { effects: script === null ? [] : JSON.parse(script).effects, isComplete };
}

describe("reading the explanation of a set's keyword", () => {
  it.each([
    ["When this Digimon attacks, draw 1 card.", { trigger: "WhenAttacking", actions: [draw] }],
    ["[When Attacking] ＜Draw 1＞.", { trigger: "WhenAttacking", actions: [draw] }],
    ["When you play this Digimon, draw 1 card.", { trigger: "OnPlay", actions: [draw] }],
    ["When this Digimon digivolves, gain 1 memory.", { trigger: "WhenDigivolving", actions: [memory] }],
    ["At the end of your opponent’s turn, gain 1 memory.", { trigger: "EndOfOpponentsTurn", actions: [memory] }],
    [
      "Once per turn, when this Digimon attacks, unsuspend this Digimon.",
      { trigger: "WhenAttacking", frequency: "OncePerTurn", actions: [{ kind: "Unsuspend" }] },
    ],
    [
      "When this Digimon attacks, it gets +2000 DP for the turn.",
      { trigger: "WhenAttacking", actions: [{ kind: "ModifyDP", amount: 2000, target: { isSelf: true } }] },
    ],
    ["This Digimon gets +2000 DP.", { trigger: "AllTurns", actions: [{ kind: "ModifyDP", duration: "permanent" }] }],
    [
      "When this Digimon deletes an opponent's Digimon in battle, gain 1 memory.",
      { trigger: "AllTurns", actions: [{ kind: "SubTrigger", event: "whenDeletesInBattle", actions: [memory] }] },
    ],
  ])("reads %s", async (text, effect) => {
    expect(await read(text)).toMatchObject({ effects: [effect], isComplete: true });
  });

  it("reads each sentence that names its own moment as one effect", async () => {
    expect(
      await read("When this Digimon attacks, draw 1 card. When this Digimon is deleted, gain 1 memory."),
    ).toMatchObject({
      effects: [
        { trigger: "WhenAttacking", actions: [draw] },
        { trigger: "OnDeletion", actions: [memory] },
      ],
      isComplete: true,
    });
  });

  it.each(["Draw 1 card.", "This Digimon hits harder.", "＜Blocker＞", "[Security] ＜Draw 1＞."])(
    "leaves %s to the author",
    async (text) => {
      expect(await read(text)).toEqual({ effects: [], isComplete: false });
    },
  );
});
