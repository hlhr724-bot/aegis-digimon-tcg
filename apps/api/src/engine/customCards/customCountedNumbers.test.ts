import { describe, expect, it } from "vitest";
import { setupCustomScriptMatch } from "#api/engine/testkit/setupCustomScriptMatch";
import "#api/cards/index";

const ownWisps = {
  zone: "battleArea",
  controller: "mine",
  nameOrTrait: [{ tokens: ["Lantern Wisp"], match: "nameExact" }],
};
const opponentDigimon = { controller: "opponent", kind: ["Digimon"] };
const forEachWisp = { per: 1, unit: "cards", filter: ownWisps };
const forEveryTwoWisps = { ...forEachWisp, per: 2 };
const levelFourPlusWisps = { op: "lte", value: 4, scaling: forEachWisp };
const losesDp = (amount: number) => ({
  kind: "ModifyDP",
  target: { filter: opponentDigimon, count: 1 },
  amount,
  duration: "forTheTurn",
});
const cards = { wisp: { name: "Lantern Wisp" }, other: { name: "Lantern Wisp Keeper" } };

function setupCount({ action, wisps, trash = [] }: { action: unknown; wisps: number; trash?: number[] }) {
  return setupCustomScriptMatch({
    cards: {
      ...cards,
      source: { name: "Lantern Bearer", effects: [{ trigger: "OnPlay", actions: [action] }] },
      levelFive: { name: "Tall Shade", level: 5, dp: 12000 },
      levelSix: { name: "Vast Shade", level: 6, dp: 12000 },
      costNine: { name: "Costly Shade", level: 3, playCost: 9 },
    },
    board: ({ source, wisp, other, levelFive, levelSix, costNine }) => {
      const byLevel: Record<number, string> = { 3: costNine, 5: levelFive, 6: levelSix };
      return {
        0: {
          battleArea: [...Array<string>(wisps).fill(wisp), other],
          hand: [{ card: source, as: "source" }],
          deck: Array<string>(6).fill(levelSix),
          trash: trash.map((level) => ({ card: byLevel[level]!, as: `trash${level}` })),
        },
        1: { battleArea: [{ card: levelFive, as: "target" }] },
      };
    },
  });
}

describe("custom level maximum that grows for each card with a custom name", () => {
  it.each([
    [0, false],
    [1, true],
  ])("deletes a level 5 Digimon with %i such cards: %s", async (wisps, isDeleted) => {
    const match = setupCount({
      wisps,
      action: {
        kind: "Delete",
        target: { filter: { ...opponentDigimon, levelComparison: levelFourPlusWisps }, count: 1 },
      },
    });
    await match.play("source");
    expect(match.state.players[1]!.trash).toHaveLength(isDeleted ? 1 : 0);
  });

  it.each([
    [0, []],
    [1, [5]],
    [2, [5, 6]],
  ])("returns cards from the trash with %i such cards: %j", async (wisps, returnedLevels) => {
    const match = setupCount({
      wisps,
      trash: [5, 6],
      action: {
        kind: "Return",
        target: { filter: { zone: "trash", controller: "mine", levelComparison: levelFourPlusWisps }, count: "all" },
        to: "hand",
      },
    });
    const expected = returnedLevels.map((level) => match.inst(`trash${level}`).instanceId);
    await match.play("source");
    expect(match.state.players[0]!.hand.map(({ instanceId }) => instanceId)).toEqual(expected);
  });
});

describe("custom play cost reduced for each card with a custom name", () => {
  it.each([
    [0, 1],
    [1, 3],
    [3, 7],
  ])("with %i such cards leaves %i memory", async (wisps, memory) => {
    const match = setupCustomScriptMatch({
      memory: 10,
      cards: {
        ...cards,
        source: {
          playCost: 9,
          effects: [
            {
              trigger: "Static",
              actions: [
                {
                  kind: "Replacement",
                  event: "wouldBePlayed",
                  mode: "reduceCost",
                  amount: 2,
                  sourceFilter: { isSelfRef: true },
                  scaling: forEachWisp,
                },
              ],
            },
          ],
        },
      },
      board: ({ source, wisp, other }) => ({
        0: { battleArea: [...Array<string>(wisps).fill(wisp), other], hand: [{ card: source, as: "source" }] },
        1: {},
      }),
    });
    await match.play("source");
    expect(match.state.memory).toBe(memory);
  });
});

describe("custom amounts scaled by cards with a custom name", () => {
  it.each([
    [{ ...losesDp(-1000), scaling: forEachWisp }, 3, 9000],
    [{ ...losesDp(-1000), scaling: forEveryTwoWisps }, 3, 11000],
    [{ ...losesDp(-1000), scaling: forEveryTwoWisps }, 1, 12000],
    [{ kind: "RepeatPerCount", countSource: "youHave", countFilter: ownWisps, action: losesDp(-2000) }, 3, 6000],
    [
      { kind: "RepeatPerCount", countSource: "youHave", countScaling: forEveryTwoWisps, action: losesDp(-2000) },
      5,
      8000,
    ],
  ])("DP: %j with %i such cards leaves %i DP", async (action, wisps, dp) => {
    const match = setupCount({ action, wisps });
    await match.play("source");
    expect(match.perm("target").currentDP).toBe(dp);
  });

  it.each([
    [{ kind: "Draw", controller: "mine", amount: 1, scaling: forEveryTwoWisps }, 2, 2],
    [{ kind: "GainMemory", amount: 1, scaling: forEveryTwoWisps }, 0, 4],
  ])("for every 2 of 5 such cards: %j", async (action, handCount, memory) => {
    const match = setupCount({ action, wisps: 5 });
    await match.play("source");
    expect(match.state.players[0]!.hand).toHaveLength(handCount);
    expect(match.state.memory).toBe(memory);
  });
});

describe("custom counts outside the battle area", () => {
  const named = (name: string) => [{ tokens: [name], match: "nameExact" }];
  const inZone = (zone: string | string[]) => ({ controller: "mine", zone, nameOrTrait: named("Grave Moth") });
  const memoryFor = (scaling: object) => ({ kind: "GainMemory", amount: 1, scaling: { per: 1, ...scaling } });
  const memoryIf = (condition: object) => ({ kind: "GainMemory", amount: 1, condition });

  function setupZones({ action, wisps = 1 }: { action: object; wisps?: number }) {
    return setupCustomScriptMatch({
      cards: {
        ...cards,
        source: { effects: [{ trigger: "OnPlay", actions: [action] }] },
        moth: { name: "Grave Moth", level: 5, dp: 5000 },
        small: { name: "Dust Moth", level: 3, dp: 1000 },
      },
      board: ({ source, wisp, moth, small }) => ({
        0: {
          battleArea: [...Array<string>(wisps).fill(wisp), { card: moth, linked: [moth] }],
          hand: [{ card: source, as: "source" }, moth, moth, moth],
          deck: [moth, moth, moth, small],
          security: [moth, small],
          trash: [
            { card: moth, as: "moth" },
            { card: small, as: "small" },
          ],
        },
        1: {},
      }),
    });
  }

  it.each([
    ["deck", { unit: "cards", filter: inZone("deck") }, 3],
    ["linked cards", { unit: "cards", filter: inZone("linked") }, 1],
    ["battle area and trash", { unit: "cards", filter: inZone(["battleArea", "trash"]) }, 2],
    ["security", { unit: "security", filter: { controller: "mine", nameOrTrait: named("Grave Moth") } }, 1],
  ])("counts only the named cards in the %s", async (_zone, scaling, gained) => {
    const match = setupZones({ action: memoryFor(scaling) });
    match.state.memory = 4;
    await match.play("source");
    expect(match.state.memory).toBe(1 + gained);
  });

  it.each([
    [0, 0],
    [1, 1],
  ])("a trash condition with a scaled level and %i such cards gains %i memory", async (wisps, gained) => {
    const filter = { zone: "trash", controller: "mine", levelComparison: levelFourPlusWisps };
    const match = setupZones({ wisps, action: memoryIf({ kind: "youHave", count: 2, filter }) });
    await match.play("source");
    expect(match.state.memory).toBe(2 + gained);
  });

  it("returns only cards within a fixed DP maximum", async () => {
    const filter = { zone: "trash", controller: "mine", dpAtMost: 1000 };
    const match = setupZones({ action: { kind: "Return", target: { filter, count: "all" }, to: "hand" } });
    const small = match.inst("small").instanceId;
    const moth = match.inst("moth").instanceId;
    await match.play("source");
    const hand = match.state.players[0]!.hand.map(({ instanceId }) => instanceId);
    expect(hand).toContain(small);
    expect(hand).not.toContain(moth);
  });

  it.each([1, 2])("trashes one card from the hand for each of %i such cards", async (wisps) => {
    const target = { filter: { zone: "hand", controller: "mine" }, count: 1 };
    const match = setupZones({ wisps, action: { kind: "Trash", target, scaling: forEachWisp } });
    await match.play("source");
    expect(match.state.players[0]!.hand).toHaveLength(3 - wisps);
  });
});
