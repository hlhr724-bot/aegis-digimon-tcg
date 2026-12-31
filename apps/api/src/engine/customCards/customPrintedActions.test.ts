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

async function readPrinted(effectText: string) {
  const { isComplete, script } = await suggestScript({ index, request: { effectText } });
  expect(isComplete).toBe(true);
  return { effectText, effects: (JSON.parse(script ?? "{}") as ScriptPiece).effects };
}

const option = {
  kind: CardKind.Option,
  level: undefined,
  dp: undefined,
  playCost: 1,
  colors: [CardColor.Red],
  effects: [{ trigger: "Main", actions: [{ kind: "PlaceInBattleAreaSelf" }] }],
};
const beacon = { ...option, name: "Tide Beacon" };
const imitation = { ...option, name: "Tide Beacon Copy" };
const tidefolk = { types: ["Tidefolk"] };
const tamer = { kind: CardKind.Tamer, level: undefined, dp: undefined };

describe("printed effects that count named Options", () => {
  it.each([0, 1, 3])("reduces the play cost for exactly %i matching placed Options", async (count) => {
    const source = await readPrinted(
      "When this card would be played, reduce the paid play cost by 2 for each placed [Tide Beacon] in your battle area.",
    );
    const match = setupCustomScriptMatch({
      memory: 10,
      cards: { source: { ...source, playCost: 9 }, beacon, imitation, namesake: { name: beacon.name } },
      board: (ids) => ({
        0: {
          battleArea: [ids.imitation, ids.namesake, ...Array<string>(count).fill(ids.beacon)],
          hand: [{ card: ids.source, as: "play" }],
        },
        1: { battleArea: [ids.beacon] },
      }),
    });
    await match.play("play");
    expect(match.state.memory).toBe(1 + 2 * count);
  });

  it.each([1, 2])("checks victory at the start of turn with %i placed Options", async (count) => {
    const source = await readPrinted(
      "[Start of Your Turn] If your battle area has 2 or more placed [Tide Beacon]s, you win the game.",
    );
    const match = setupCustomScriptMatch({
      cards: { source, beacon, imitation },
      board: (ids) => ({
        0: {
          battleArea: [ids.source, ids.imitation, ...Array<string>(count).fill(ids.beacon)],
          deck: [ids.beacon, ids.beacon],
        },
        1: { battleArea: [ids.beacon] },
      }),
    });
    await match.ready();
    void match.engine.runOneTurn();
    await match.resolve();
    expect(match.state.winnerSeat).toBe(count === 2 ? 0 : -1);
  });

  it.each([0, 1])("increases a deletion level maximum once for each of %i placed Options", async (count) => {
    const source = await readPrinted(
      "[On Play] Delete 1 of your opponent's level 4 or lower Digimon. For each placed [Tide Beacon] in your battle area, add 1 to this effect's level maximum.",
    );
    const match = setupCustomScriptMatch({
      cards: { source, beacon, imitation, target: { level: 5 } },
      board: (ids) => ({
        0: {
          battleArea: [ids.imitation, ...Array<string>(count).fill(ids.beacon)],
          hand: [{ card: ids.source, as: "play" }],
        },
        1: { battleArea: [ids.target] },
      }),
    });
    await match.play("play");
    expect(match.state.players[1]!.trash).toHaveLength(count);
  });

  it.each([
    [1, 3, true],
    [1, 4, false],
    [2, 4, true],
    [4, 5, false],
  ] as const)("applies the level bonus only once with %i Options and level %i", async (count, level, succeeds) => {
    const source = await readPrinted(
      "[On Play][When Digivolving] You may play 1 level 3 or lower Digimon card with the [Tidefolk] trait from your trash without paying the cost. If your battle area has 2 or more placed [Tide Beacon]s, add 1 to this effect's level maximum.",
    );
    const match = setupCustomScriptMatch({
      cards: { source, beacon, imitation, recruit: { ...tidefolk, level }, outsider: { level: 3 } },
      board: (ids) => ({
        0: {
          battleArea: [ids.imitation, ...Array<string>(count).fill(ids.beacon)],
          hand: [{ card: ids.source, as: "play" }],
          trash: [ids.outsider, ids.recruit],
        },
        1: {},
      }),
    });
    await match.play("play");
    expect(match.state.players[0]!.trash.map(({ cardId }) => cardId)).toEqual(
      succeeds ? [match.cardIds.outsider] : [match.cardIds.outsider, match.cardIds.recruit],
    );
    expect(match.state.memory).toBe(2);
  });
});

describe("printed reactions to a linked card", () => {
  const REDUCED = "with the cost reduced by 2";
  const FREE = "without paying the cost";
  const linkable = { linkDp: 1000, linkRequirementText: "[Link] [Harbor] trait: Cost 1" };
  const cards = {
    plug: { ...linkable, ...tidefolk },
    outsidePlug: { ...linkable, types: ["Other"] },
    host: { types: ["Harbor"] },
    recruit: { ...tidefolk, playCost: 4 },
    signal: { ...option, ...tidefolk, playCost: 3 },
    outsider: { types: ["Other"], playCost: 2 },
  };

  it.each([
    { terms: REDUCED, link: "plug", held: "recruit", declined: false, isPaid: true, memory: 2 },
    { terms: REDUCED, link: "plug", held: "signal", declined: false, isPaid: true, memory: 3 },
    { terms: FREE, link: "plug", held: "recruit", declined: false, isPaid: true, memory: 4 },
    { terms: FREE, link: "plug", held: "signal", declined: false, isPaid: true, memory: 4 },
    { terms: REDUCED, link: "plug", held: "recruit", declined: true, isPaid: false, memory: 4 },
    { terms: REDUCED, link: "plug", held: "outsider", declined: false, isPaid: false, memory: 4 },
    { terms: REDUCED, link: "outsidePlug", held: "recruit", declined: false, isPaid: false, memory: 4 },
  ] as const)(
    "links $link while holding $held $terms, declined $declined",
    async ({ terms, link, held, declined, isPaid, memory }) => {
      const watcher = await readPrinted(
        `[Your Turn] When [Tidefolk] trait cards link to any of your Digimon, by suspending this Tamer, you may play or use 1 [Tidefolk] trait card from your hand ${terms}.`,
      );
      const match = setupCustomScriptMatch({
        autoDeclineOptional: declined,
        cards: { ...cards, watcher: { ...watcher, ...tamer } },
        board: (ids) => ({
          0: {
            battleArea: [
              { card: ids.watcher, as: "watcher" },
              { card: ids.host, as: "host" },
            ],
            hand: [{ card: ids[link], as: "link" }, ids[held]],
          },
          1: {},
        }),
      });
      await match.ready();
      expect(
        match.engine.applyIntent(0, {
          type: "linkCard",
          instanceId: match.inst("link").instanceId,
          targetPermanentId: match.perm("host").permanentId,
        }),
      ).toEqual({ ok: true });
      await match.resolve();
      const player = match.state.players[0]!;
      expect(match.perm("host").linked).toHaveLength(1);
      expect(match.perm("watcher").isSuspended).toBe(isPaid);
      expect(player.hand.map(({ cardId }) => cardId)).toEqual(isPaid ? [] : [match.cardIds[held]]);
      expect(player.battleArea.map(({ topCard }) => topCard.cardId)).toEqual([
        match.cardIds.watcher,
        match.cardIds.host,
        ...(isPaid ? [match.cardIds[held]] : []),
      ]);
      expect(match.state.memory).toBe(memory);
    },
  );
});

describe("printed triggers and card destinations", () => {
  it("places a named Option from trash and fires the matching watcher", async () => {
    const watcher = await readPrinted(
      "[All Turns][Once Per Turn] When [Tide Beacon] is placed in the battle area, gain 2 memory.",
    );
    const source = await readPrinted(
      "[On Play] You may place 1 [Tide Beacon] from your hand or trash in the battle area.",
    );
    const match = setupCustomScriptMatch({
      cards: { source, watcher, beacon, imitation },
      board: (ids) => ({
        0: { battleArea: [ids.watcher], hand: [{ card: ids.source, as: "play" }, ids.imitation], trash: [ids.beacon] },
        1: {},
      }),
    });
    await match.play("play");
    const player = match.state.players[0]!;
    expect(player.battleArea.map(({ topCard }) => topCard.cardId)).toEqual([
      match.cardIds.watcher,
      match.cardIds.source,
      match.cardIds.beacon,
    ]);
    expect(player.trash).toHaveLength(0);
    expect(match.state.memory).toBe(4);
    expect(player.hand[0]!.cardId).toBe(match.cardIds.imitation);
  });

  it("reacts to an allied Tamer deletion, chooses the right trait and stops after the first activation", async () => {
    const watcher = await readPrinted(
      "[All Turns][Once Per Turn] When any of your Tamers are deleted, you may place 1 [Tidefolk] trait card from your trash as your top security card.",
    );
    const match = setupCustomScriptMatch({
      cards: { watcher, tamer, tidefolk, outsider: { types: ["Other"] } },
      board: (ids) => ({
        0: {
          battleArea: [ids.watcher, { card: ids.tamer, as: "first" }, { card: ids.tamer, as: "second" }],
          trash: [ids.outsider, ids.tidefolk, ids.tidefolk],
          security: [ids.outsider],
        },
        1: { battleArea: [{ card: ids.tamer, as: "enemy" }] },
      }),
    });
    await match.ready();
    const player = match.state.players[0]!;
    for (const alias of ["enemy", "first", "second"]) {
      await advance(match.engine).verb.deletePermanent([match.perm(alias).permanentId], "byEffect");
      await match.resolve();
      expect(player.security.map(({ cardId }) => cardId)).toEqual(
        alias === "enemy" ? [match.cardIds.outsider] : [match.cardIds.tidefolk, match.cardIds.outsider],
      );
    }
  });

  it("checks a used Option's cost before trashing the opponent's security", async () => {
    const watcher = await readPrinted(
      "[Your Turn][Once Per Turn] When you use a 3 use cost Option card, trash 1 of your opponent's security cards.",
    );
    const match = setupCustomScriptMatch({
      memory: 10,
      cards: { watcher, cheap: beacon, costly: { ...imitation, playCost: 3 } },
      board: (ids) => ({
        0: {
          battleArea: [ids.watcher],
          hand: [
            { card: ids.cheap, as: "cheap" },
            { card: ids.costly, as: "costly" },
          ],
        },
        1: { security: [ids.cheap, ids.costly] },
      }),
    });
    await match.play("cheap");
    expect(match.state.players[1]!.security).toHaveLength(2);
    await match.play("costly");
    expect(match.state.players[1]!.trash.map(({ cardId }) => cardId)).toEqual([match.cardIds.cheap]);
  });

  it.each([true, false])("plays the card trashed from security only on acceptance, declined %s", async (declined) => {
    const source = await readPrinted(
      "When trashed from the security stack, you may play this card without paying the cost.",
    );
    const match = setupCustomScriptMatch({
      autoDeclineOptional: declined,
      cards: { source },
      board: (ids) => ({ 0: { security: [ids.source] }, 1: {} }),
    });
    await match.ready();
    await advance(match.engine).verb.trashFromSecurity(0, 1);
    await match.resolve();
    const player = match.state.players[0]!;
    expect(player.battleArea.map(({ topCard }) => topCard.cardId)).toEqual(declined ? [] : [match.cardIds.source]);
    expect(player.trash.map(({ cardId }) => cardId)).toEqual(declined ? [match.cardIds.source] : []);
    expect(match.state.memory).toBe(5);
  });

  it("keeps both actions in one deletion trigger and respects the second card's trait and level", async () => {
    const watcher = await readPrinted(
      "[All Turns][Once Per Turn] When any other Digimon or Tamers are deleted, you may place 1 [Tide Beacon] from your hand or trash in the battle area. Then, you may play 1 level 4 or lower Digimon card with the [Tidefolk] trait from your trash without paying the cost.",
    );
    const match = setupCustomScriptMatch({
      cards: { watcher, beacon, recruit: { ...tidefolk, level: 4 }, high: { ...tidefolk, level: 5 }, tamer },
      board: (ids) => ({
        0: { battleArea: [ids.watcher], hand: [ids.beacon], trash: [ids.high, ids.recruit] },
        1: { battleArea: [{ card: ids.tamer, as: "enemy" }] },
      }),
    });
    await match.ready();
    const player = match.state.players[0]!;
    expect(player.battleArea).toHaveLength(1);
    await advance(match.engine).verb.deletePermanent([match.perm("enemy").permanentId], "byEffect");
    await match.resolve();
    expect(player.battleArea.map(({ topCard }) => topCard.cardId)).toEqual([
      match.cardIds.watcher,
      match.cardIds.beacon,
      match.cardIds.recruit,
    ]);
    expect(player.trash.map(({ cardId }) => cardId)).toEqual([match.cardIds.high]);
    expect(match.state.memory).toBe(5);
  });

  it.each(["trait", "text"] as const)(
    "takes the %s match and returns the rest above the unrevealed deck",
    async (key) => {
      const source = await readPrinted(
        "[On Play] Reveal the top 3 cards of your deck. Add 1 card with the [Tidefolk] trait or [Tide Beacon] in its text among them to the hand. Return the rest to the top of the deck.",
      );
      const match = setupCustomScriptMatch({
        cards: { source, trait: tidefolk, text: { effectText: "[Tide Beacon]" }, outsider: {}, bottom: {} },
        board: (ids) => ({
          0: { hand: [{ card: ids.source, as: "play" }], deck: [ids.outsider, ids[key], ids.outsider, ids.bottom] },
          1: {},
        }),
      });
      await match.play("play");
      const player = match.state.players[0]!;
      expect(player.hand.map(({ cardId }) => cardId)).toEqual([match.cardIds[key]]);
      expect(player.deck.map(({ cardId }) => cardId)).toEqual([
        match.cardIds.outsider,
        match.cardIds.outsider,
        match.cardIds.bottom,
      ]);
    },
  );
});
