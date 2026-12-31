import type { SuggestCustomScriptRequest } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { beforeAll, describe, expect, it } from "vitest";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import { suggestScript } from "#api/customCards/suggestion/suggestScript";
import { advance } from "#api/engine/testkit/advance";
import { setupCustomScriptMatch } from "#api/engine/testkit/setupCustomScriptMatch";
import "#api/cards/index";

let index: SuggestionIndex;

beforeAll(async () => {
  index = await getSuggestionIndex();
}, 120_000);

async function readPrinted(request: SuggestCustomScriptRequest) {
  const { isComplete, script } = await suggestScript({ index, request });
  expect(isComplete).toBe(true);
  return { ...request, effects: (JSON.parse(script ?? "{}") as ScriptPiece).effects };
}

const tamer = { kind: CardKind.Tamer, level: undefined, dp: undefined };

describe("printed reductions of this card's own digivolution cost", () => {
  it.each([
    ["Tide Relic", 5 - 1],
    ["Other Relic", 5 - 4],
  ])("digivolves over a stack with %s", async (relicName, memory) => {
    const evolved = await readPrinted({
      effectText:
        "When a Digimon with [Tide Relic] in its digivolution cards would digivolve into this card, reduce the digivolution cost by 3.",
    });
    const match = setupCustomScriptMatch({
      cards: {
        evolved: { ...evolved, level: 5, evoCosts: [{ color: CardColor.Red, level: 4, memoryCost: 4 }] },
        base: { level: 4, colors: [CardColor.Red] },
        relic: { name: relicName, level: 3 },
      },
      board: (ids) => ({
        0: {
          battleArea: [{ card: ids.base, as: "base", under: [ids.relic] }],
          hand: [{ card: ids.evolved, as: "evolved" }],
        },
        1: {},
      }),
    });
    await match.ready();
    expect(
      match.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: match.perm("base").permanentId,
        instanceId: match.inst("evolved").instanceId,
      }),
    ).toEqual({ ok: true });
    await match.resolve();
    expect(match.state.memory).toBe(memory);
  });

  it.each([
    [[CardColor.Blue], 5 - 3],
    [[CardColor.Blue, CardColor.Black], 5 - 2],
    [[CardColor.Green], 5 - 4],
  ])("counts the Tamers of the printed colors %j", async (colors, memory) => {
    const evolved = await readPrinted({
      effectText:
        "When one of your Digimon would digivolve into this card, reduce the digivolution cost by 1 for each blue or black Tamer you have in play.",
    });
    const match = setupCustomScriptMatch({
      cards: {
        evolved: { ...evolved, level: 5, evoCosts: [{ color: CardColor.Red, level: 4, memoryCost: 4 }] },
        base: { level: 4, colors: [CardColor.Red] },
        first: { ...tamer, colors: [colors[0]!] },
        second: { ...tamer, colors: [colors[1] ?? CardColor.Yellow] },
      },
      board: (ids) => ({
        0: {
          battleArea: [{ card: ids.base, as: "base" }, ids.first, ids.second],
          hand: [{ card: ids.evolved, as: "evolved" }],
        },
        1: {},
      }),
    });
    await match.ready();
    expect(
      match.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: match.perm("base").permanentId,
        instanceId: match.inst("evolved").instanceId,
      }),
    ).toEqual({ ok: true });
    await match.resolve();
    expect(match.state.memory).toBe(memory);
  });
});

describe("printed digivolution onto a Tamer", () => {
  it.each([
    {
      effectText:
        "You may digivolve this card from your hand onto one of your [Tide Keeper] cards as if the Tamer is a level 3 red Digimon for a digivolution cost of 1.",
      base: "keeper",
      wrongBase: "stranger",
      cost: 1,
    },
    {
      effectText:
        "You may digivolve this card from your hand onto one of your green Tamers as if the Tamer is a level 3 black Digimon.",
      base: "stranger",
      wrongBase: "keeper",
      cost: 2,
    },
  ] as const)("accepts only the printed Tamer: $effectText", async ({ effectText, base, wrongBase, cost }) => {
    const evolved = await readPrinted({ effectText });
    const match = setupCustomScriptMatch({
      cards: {
        evolved: {
          ...evolved,
          level: 4,
          evoCosts: [
            { color: CardColor.Red, level: 3, memoryCost: 3 },
            { color: CardColor.Black, level: 3, memoryCost: 2 },
          ],
        },
        keeper: { ...tamer, name: "Tide Keeper", colors: [CardColor.Blue] },
        stranger: { ...tamer, name: "Stranger", colors: [CardColor.Green] },
      },
      board: (ids) => ({
        0: {
          battleArea: [
            { card: ids.keeper, as: "keeper" },
            { card: ids.stranger, as: "stranger" },
          ],
          hand: [{ card: ids.evolved, as: "evolved" }],
        },
        1: {},
      }),
    });
    await match.ready();
    const digivolveOnto = (alias: "keeper" | "stranger") =>
      match.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: match.perm(alias).permanentId,
        instanceId: match.inst("evolved").instanceId,
      });
    expect(digivolveOnto(wrongBase)).toMatchObject({ ok: false });
    expect(digivolveOnto(base)).toEqual({ ok: true });
    await match.resolve();
    expect(match.perm(base).topCard.cardId).toBe(match.cardIds.evolved);
    expect(match.state.memory).toBe(5 - cost);
  });
});

describe("printed links between effects", () => {
  it("activates its own security effect when it leaves the security stack", async () => {
    const source = await readPrinted({
      effectText: "When this card is trashed from the security stack, activate its [Security] effects.",
      securityEffectText: "[Security] Gain 2 memory.",
    });
    const match = setupCustomScriptMatch({
      memory: 3,
      cards: { source },
      board: (ids) => ({ 0: { security: [ids.source] }, 1: {} }),
    });
    await match.ready();
    await advance(match.engine).verb.trashFromSecurity(0, 1);
    await match.resolve();
    expect(match.state.memory).toBe(5);
  });

  it.each([
    ["Tide Beacon", 2],
    ["Other Beacon", 0],
  ])("gains memory only when %s played it", async (name, gained) => {
    const recruit = await readPrinted({
      effectText: "[On Play] ＜Draw 1＞. Then, if this card was played by [Tide Beacon]'s effect, gain 2 memory.",
    });
    const match = setupCustomScriptMatch({
      cards: {
        recruit: { ...recruit, name: "Tide Recruit" },
        source: {
          name,
          playCost: 1,
          effects: [
            {
              trigger: "OnPlay",
              actions: [
                {
                  kind: "PlayWithoutCost",
                  target: {
                    filter: {
                      controller: "mine",
                      nameOrTrait: [{ tokens: ["Tide Recruit"], match: "nameExact" }],
                    },
                    count: 1,
                  },
                  from: ["trash"],
                  payCost: false,
                },
              ],
            },
          ],
        },
        filler: {},
      },
      board: (ids) => ({
        0: { hand: [{ card: ids.source, as: "source" }], trash: [ids.recruit], deck: [ids.filler, ids.filler] },
        1: {},
      }),
    });
    await match.play("source");
    expect(match.state.players[0]!.hand).toHaveLength(1);
    expect(match.state.memory).toBe(5 - 1 + gained);
  });
});
