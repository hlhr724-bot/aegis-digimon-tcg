import { beforeAll, describe, expect, it, vi } from "vitest";
import type { SuggestCustomScriptRequest } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import { suggestScript } from "#api/customCards/suggestion/suggestScript";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

const rules = { keywordNames: ["Berserk", "Last Stand"], tokenNames: ["Sparkling"] };
let index: SuggestionIndex;

beforeAll(async () => {
  index = await getSuggestionIndex();
});

async function suggest(request: SuggestCustomScriptRequest) {
  const { script, isComplete } = await suggestScript({ index, request, rules });
  return { effects: script === null ? [] : JSON.parse(script).effects, isComplete };
}

describe("suggesting a script that names the set's own keywords and Tokens", () => {
  it.each(["＜Berserk＞", "<Berserk>", "＜berserk＞ (When this Digimon attacks, it gets +2000 DP for the turn.)"])(
    "reads %s as a printed keyword",
    async (effectText) => {
      expect(await suggest({ effectText })).toEqual({
        effects: [{ trigger: "Static", actions: [], customKeywords: ["Berserk"] }],
        isComplete: true,
      });
    },
  );

  it("reads the set's keyword next to an official one, also as inherited text", async () => {
    const { effects, isComplete } = await suggest({
      effectText: "＜Blocker＞ ＜Last Stand＞",
      inheritedEffectText: "＜Berserk＞",
    });
    expect(isComplete).toBe(true);
    expect(effects).toMatchObject([
      { keywords: [{ keyword: "Blocker" }] },
      { customKeywords: ["Last Stand"] },
      { isInherited: true, customKeywords: ["Berserk"] },
    ]);
  });

  it("plays the set's Token at each printed timing", async () => {
    const { effects, isComplete } = await suggest({
      effectText: "[On Play] [When Digivolving] You may play 2 [Sparkling] Tokens without paying their costs.",
    });
    const actions = [
      { kind: "PlayCustomToken", customTokens: ["Sparkling"], count: 2, payCost: false, optional: true },
    ];
    expect(isComplete).toBe(true);
    expect(effects).toEqual([
      { trigger: "OnPlay", actions },
      { trigger: "WhenDigivolving", actions },
    ]);
  });

  it("keeps the printed limit and ignores the printed Token facts", async () => {
    const { effects } = await suggest({
      effectText: "[When Attacking] [Once Per Turn] Play 1 [Sparkling] Token. (Digimon/Yellow/3000 DP/＜Blocker＞)",
    });
    expect(effects).toEqual([
      {
        trigger: "WhenAttacking",
        frequency: "OncePerTurn",
        actions: [{ kind: "PlayCustomToken", customTokens: ["Sparkling"], count: 1, payCost: false }],
      },
    ]);
  });

  it("does not guess a keyword or a Token that the set lacks", async () => {
    expect(await suggest({ effectText: "＜Frenzy＞" })).toEqual({ effects: [], isComplete: false });
    expect(await suggest({ effectText: "[On Play] Play 1 [Unknown] Token." })).toEqual({
      effects: [],
      isComplete: false,
    });
  });
});
