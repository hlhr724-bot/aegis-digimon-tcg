import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { describe, expect, it } from "vitest";
import { advance } from "#api/engine/testkit/advance";
import { setupCustomScriptMatch } from "#api/engine/testkit/setupCustomScriptMatch";
import "#api/cards/index";

const option = { kind: CardKind.Option, level: undefined, dp: undefined, playCost: 1, colors: [CardColor.Red] };
const placesItself = [{ trigger: "Main", actions: [{ kind: "PlaceInBattleAreaSelf" }] }];
const gainsMemory = { kind: "GainMemory", amount: 2 };
const self = { filter: { isSelfRef: true }, count: 1, isSelf: true };
const writs = {
  ownWrit: { ...option, name: "Cinder Writ", types: ["Cinder Court"], effects: placesItself },
  otherWrit: { ...option, name: "Cinder Writ Copy", types: ["Ash Court"], effects: placesItself },
};
const countsCinderWrits = {
  kind: "youHave",
  count: 7,
  filter: { nameOrTrait: [{ tokens: ["Cinder Writ"], match: "nameExact" }] },
};

function watchPlacedOptions({ filter = {}, actions }: { filter?: object; actions: unknown[] }) {
  return {
    trigger: "YourTurn",
    actions: [
      {
        kind: "SubTrigger",
        event: "whenOptionPlayed",
        sourceFilter: { controller: "mine", kind: ["Option"], ...filter },
        actions,
      },
    ],
  };
}

describe("custom trigger on an Option placed in the battle area", () => {
  it.each([
    ["trait", { tokens: ["Cinder Court"], match: "trait" }],
    ["name", { tokens: ["Cinder Writ"], match: "nameExact" }],
  ])("reacts only to an Option with the custom %s", async (_kind, reference) => {
    const match = setupCustomScriptMatch({
      cards: {
        ...writs,
        watcher: {
          effects: [watchPlacedOptions({ filter: { nameOrTrait: [reference] }, actions: [gainsMemory] })],
        },
      },
      board: ({ watcher, ownWrit, otherWrit }) => ({
        0: {
          battleArea: [watcher],
          hand: [
            { card: ownWrit, as: "own" },
            { card: otherWrit, as: "other" },
          ],
        },
        1: {},
      }),
    });
    await match.play("other");
    expect(match.state.memory).toBe(4);
    await match.play("own");
    expect(match.state.memory).toBe(5);
    expect(match.state.players[0]!.battleArea).toHaveLength(3);
  });
});

describe("custom card trashed from security", () => {
  it("plays itself without paying its cost", async () => {
    const match = setupCustomScriptMatch({
      cards: {
        returning: {
          effects: [
            { trigger: "OnDiscardSecurity", actions: [{ kind: "PlayWithoutCost", target: self, payCost: false }] },
          ],
        },
      },
      board: ({ returning }) => ({ 0: { security: [{ card: returning, as: "returning" }] }, 1: {} }),
    });
    await match.ready();
    await advance(match.engine).verb.trashFromSecurity(0, 1);
    await match.resolve();
    const [player] = match.state.players;
    expect(player!.battleArea.map(({ topCard }) => topCard.cardId)).toEqual([match.cardIds.returning]);
    expect(player!.security).toHaveLength(0);
    expect(player!.trash).toHaveLength(0);
    expect(match.state.memory).toBe(5);
  });
});

describe("custom trigger on the top stacked card of this Digimon", () => {
  it.each([
    ["watched", 7],
    ["neighbor", 5],
  ])("reacts when the top card of the %s Digimon is trashed: %i memory", async (alias, memory) => {
    const match = setupCustomScriptMatch({
      cards: {
        watcher: {
          effects: [
            {
              trigger: "AllTurns",
              isInherited: true,
              actions: [
                {
                  kind: "SubTrigger",
                  event: "whenDigimonTopTrashed",
                  sourceFilter: { isSelfRef: true },
                  actions: [gainsMemory],
                },
              ],
            },
          ],
        },
        plain: { level: 4 },
      },
      board: ({ watcher, plain }) => ({
        0: {
          battleArea: [
            { card: plain, as: "watched", under: [watcher, plain] },
            { card: plain, as: "neighbor", under: [plain, plain] },
          ],
        },
        1: {},
      }),
    });
    await match.ready();
    await advance(match.engine).verb.deDigivolve(match.perm(alias).permanentId, 1);
    await match.resolve();
    expect(match.perm(alias).stack).toHaveLength(1);
    expect(match.state.memory).toBe(memory);
  });
});

describe("custom card that wins with 7 cards of a custom name", () => {
  const wins = { kind: "WinGame", winner: "controller", condition: countsCinderWrits };

  it.each([
    [6, false],
    [7, true],
  ])("checked at the start of its owner's turn with %i: %s", async (count, isWon) => {
    const match = setupCustomScriptMatch({
      cards: { ...writs, winner: { effects: [{ trigger: "StartOfYourTurn", actions: [wins] }] } },
      board: ({ winner, ownWrit, otherWrit }) => ({
        0: { battleArea: [winner, otherWrit, ...Array<string>(count).fill(ownWrit)], deck: [winner, winner] },
        1: { deck: [winner, winner] },
      }),
    });
    await match.ready();
    void match.engine.runOneTurn();
    await match.resolve();
    expect(match.state.gameOver).toBe(isWon);
    expect(match.state.winnerSeat).toBe(isWon ? 0 : -1);
  });

  it.each([
    [5, false],
    [6, true],
  ])("checked when one more is placed next to %i: %s", async (count, isWon) => {
    const match = setupCustomScriptMatch({
      cards: { ...writs, winner: { effects: [watchPlacedOptions({ actions: [wins] })] } },
      board: ({ winner, ownWrit }) => ({
        0: { battleArea: [winner, ...Array<string>(count).fill(ownWrit)], hand: [{ card: ownWrit, as: "last" }] },
        1: {},
      }),
    });
    await match.play("last");
    expect(match.state.gameOver).toBe(isWon);
  });
});

describe("custom card that links itself from the trash", () => {
  it.each([
    ["with", { from: ["trash"] }],
    ["without", {}],
  ])("links to its owner's Digimon without paying, %s a source zone", async (_description, source) => {
    const recipient = { filter: { controller: "mine", kind: ["Digimon"] }, count: 1 };
    const match = setupCustomScriptMatch({
      cards: {
        ...writs,
        host: { types: ["Cinder Court"] },
        linker: {
          linkDp: 2000,
          linkRequirementText: "[Link] [Cinder Court] trait: Cost 3",
          effects: [
            {
              ...watchPlacedOptions({
                actions: [{ kind: "Link", target: self, recipient, ...source, payCost: false }],
              }),
              isFromTrash: true,
            },
          ],
        },
      },
      board: ({ host, linker, ownWrit }) => ({
        0: {
          battleArea: [{ card: host, as: "host" }],
          trash: [{ card: linker, as: "linker" }],
          hand: [{ card: ownWrit, as: "writ" }],
        },
        1: {},
      }),
    });
    await match.play("writ");
    expect(match.perm("host").linked.map(({ cardId }) => cardId)).toEqual([match.cardIds.linker]);
    expect(match.perm("host").currentDP).toBe(5000);
    expect(match.state.players[0]!.trash).toHaveLength(0);
    expect(match.state.memory).toBe(4);
  });
});
