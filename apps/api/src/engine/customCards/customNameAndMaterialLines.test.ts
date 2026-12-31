import type { SuggestCustomScriptRequest } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { beforeAll, describe, expect, it } from "vitest";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import { suggestScript } from "#api/customCards/suggestion/suggestScript";
import { observe } from "#api/engine/testkit/observe";
import { setupCustomScriptMatch } from "#api/engine/testkit/setupCustomScriptMatch";
import "#api/cards/index";

let index: SuggestionIndex;

beforeAll(async () => {
  index = await getSuggestionIndex();
}, 120_000);

async function readPrinted({ tokenNames = [], ...request }: SuggestCustomScriptRequest & { tokenNames?: string[] }) {
  const { isComplete, script } = await suggestScript({ index, request, rules: { tokenNames } });
  expect(isComplete).toBe(true);
  return { ...request, ...(JSON.parse(script ?? "{}") as ScriptPiece) };
}

const tamer = { kind: CardKind.Tamer, level: undefined, dp: undefined };

describe("printed materials from other zones", () => {
  it.each([true, false])("takes DigiXros cards from under Tamers, with the Tamer suspended %s", async (isSuspended) => {
    const commander = await readPrinted({
      effectText:
        "[Your Turn] When you play 1 Digimon with DigiXros requirements, by suspending this Tamer, you may place cards from under your Tamers as digivolution cards for a DigiXros.",
    });
    const alliance = await readPrinted({ effectText: "[DigiXros -2] [Tide Left] x [Tide Right]" });
    const match = setupCustomScriptMatch({
      cards: {
        commander: { ...commander, ...tamer },
        alliance: { ...alliance, level: 5, playCost: 8 },
        left: { name: "Tide Left" },
        right: { name: "Tide Right" },
      },
      board: (ids) => ({
        0: {
          battleArea: [{ card: ids.commander, as: "commander", under: [{ card: ids.left, as: "left" }] }],
          hand: [
            { card: ids.alliance, as: "alliance" },
            { card: ids.right, as: "right" },
          ],
        },
        1: {},
      }),
    });
    await match.ready();
    const { ok } = match.engine.applyIntent(0, {
      type: "playCard",
      instanceId: match.inst("alliance").instanceId,
      digiXros: {
        materialInstanceIds: [match.inst("left").instanceId, match.inst("right").instanceId],
        expanderPermanentIds: isSuspended ? [match.perm("commander").permanentId] : [],
      },
    });
    await match.resolve();
    expect(ok).toBe(isSuspended);
    expect(match.perm("commander").isSuspended).toBe(isSuspended);
    expect(match.state.memory).toBe(isSuspended ? 5 - 4 : 5);
  });

  it.each([
    ["Tide Union", true],
    ["Other Union", false],
  ])("counts a printed Assembly level only for %s", async (name, isAllowed) => {
    const union = await readPrinted({ effectText: "[Assembly -4] 2 Lv.3 [Tidefolk] trait cards" });
    const guest = await readPrinted({
      effectText: "This card is also treated as level 3 for [Tide Union]'s assembly.",
    });
    const match = setupCustomScriptMatch({
      cards: {
        union: { ...union, name, level: 6, playCost: 8 },
        guest: { ...guest, level: 5, types: ["Tidefolk"] },
        native: { level: 3, types: ["Tidefolk"] },
      },
      board: (ids) => ({
        0: {
          hand: [{ card: ids.union, as: "union" }],
          trash: [
            { card: ids.guest, as: "guest" },
            { card: ids.native, as: "native" },
          ],
        },
        1: {},
      }),
    });
    await match.ready();
    const { ok } = match.engine.applyIntent(0, {
      type: "playCard",
      instanceId: match.inst("union").instanceId,
      assembly: { materialInstanceIds: [match.inst("guest").instanceId, match.inst("native").instanceId] },
    });
    await match.resolve();
    expect(ok).toBe(isAllowed);
    expect(match.state.memory).toBe(isAllowed ? 5 - 4 : 5);
  });
});

describe("printed names and colors of a Digimon", () => {
  const readNameLeader = (name: string) =>
    readPrinted({ effectText: `[Your Turn] All of your Digimon with [${name}] in their names gain ＜Piercing＞.` });

  it.each([
    ["Tide Low", true],
    ["Tide High", false],
  ])("has the names of its digivolution cards up to the printed level: %s", async (name, hasName) => {
    const holder = await readPrinted({
      effectText: "[All Turns] This Digimon has all the names of level 4 and lower cards in its digivolution cards.",
    });
    const match = setupCustomScriptMatch({
      cards: {
        holder: { ...holder, level: 6 },
        low: { name: "Tide Low", level: 4 },
        high: { name: "Tide High", level: 5 },
        leader: { ...(await readNameLeader(name)), ...tamer },
      },
      board: (ids) => ({
        0: { battleArea: [{ card: ids.holder, as: "holder", under: [ids.low, ids.high] }, ids.leader] },
        1: {},
      }),
    });
    await match.ready();
    expect(observe(match.engine).hasPierce(match.perm("holder"))).toBe(hasName);
  });

  it("is left out of a name that its rule line excludes", async () => {
    const excluded = await readPrinted({ effectText: "[Rule] Name: Not treated as including [Tide]." });
    const match = setupCustomScriptMatch({
      cards: {
        excluded: { ...excluded, name: "Tidemon" },
        included: { name: "Tideling" },
        leader: { ...(await readNameLeader("Tide")), ...tamer },
      },
      board: (ids) => ({
        0: {
          battleArea: [{ card: ids.excluded, as: "excluded" }, { card: ids.included, as: "included" }, ids.leader],
        },
        1: {},
      }),
    });
    await match.ready();
    expect(observe(match.engine).hasPierce(match.perm("excluded"))).toBe(false);
    expect(observe(match.engine).hasPierce(match.perm("included"))).toBe(true);
  });

  it.each([
    ["green", 4000],
    ["white", 3000],
  ])("is also %s for effects that look for a green Digimon", async (color, dp) => {
    const holder = await readPrinted({ effectText: `[Your Turn] This Digimon is also treated as ${color}.` });
    const leader = await readPrinted({ effectText: "[Your Turn] All of your green Digimon get +1000 DP." });
    const match = setupCustomScriptMatch({
      cards: {
        holder: { ...holder, dp: 3000, colors: [CardColor.Red] },
        leader: { ...leader, ...tamer, colors: [CardColor.Green] },
      },
      board: (ids) => ({ 0: { battleArea: [{ card: ids.holder, as: "holder" }, ids.leader] }, 1: {} }),
    });
    await match.ready();
    expect(match.perm("holder").currentDP).toBe(dp);
  });

  it.each([
    [[CardColor.Red, CardColor.Blue, CardColor.Green], 4000],
    [[CardColor.Red, CardColor.Blue], 3000],
  ])("counts its colors against the printed minimum %j", async (colors, dp) => {
    const holder = await readPrinted({
      effectText: "[All Turns] While this Digimon has 3 or more colors, it gets +1000 DP.",
    });
    const match = setupCustomScriptMatch({
      cards: { holder: { ...holder, colors, dp: 3000 } },
      board: (ids) => ({ 0: { battleArea: [{ card: ids.holder, as: "holder" }] }, 1: {} }),
    });
    await match.ready();
    expect(match.perm("holder").currentDP).toBe(dp);
  });
});

describe("printed Tokens of the same set", () => {
  it("plays the Token that the text names", async () => {
    const caller = await readPrinted({
      effectText: "[On Play] Play 1 [Mournmon] Token without paying the cost.",
      tokenNames: ["Mournmon"],
    });
    const match = setupCustomScriptMatch({
      cards: {
        caller,
        token: { name: "Mournmon", isToken: true, level: undefined, playCost: undefined, dp: 2000 },
      },
      board: (ids) => ({ 0: { hand: [{ card: ids.caller, as: "caller" }] }, 1: {} }),
    });
    await match.play("caller");
    expect(match.state.players[0]!.battleArea.map(({ topCard }) => topCard.cardId)).toEqual([
      match.cardIds.caller,
      match.cardIds.token,
    ]);
  });
});
