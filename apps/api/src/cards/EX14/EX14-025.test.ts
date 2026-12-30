import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { CardColor } from "@aegis/shared/schema/enums";
import { playByAssembly } from "#api/engine/testkit/assembly";
import {
  type EngineSetup,
  type SeatSpec,
  type SetupEngineOptions,
  setupEngine,
  settle,
} from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const card = "EX14-025";
const accept = { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true, autoChooseOption: true };
const decline = { autoDeclineOptional: true, autoSelectCards: true, autoOrderTriggers: true };
const deck = ["BT1-009", "BT1-009", "BT1-009"];
const enterSecurityPrompt = "＜Recovery +1＞";

function getTopCards(s: EngineSetup, seat: 0 | 1) {
  return s.state.players[seat]!.battleArea.map(({ topCard }) => topCard.cardId);
}

function getCardIds(cards: Iterable<{ cardId: string }>) {
  return [...cards].map(({ cardId }) => cardId);
}

async function digivolveIntoShakamon({
  mine = {},
  opponent = ["BT1-009"],
  options = accept,
  preferred,
}: {
  mine?: SeatSpec;
  opponent?: SeatSpec["battleArea"];
  options?: SetupEngineOptions;
  preferred?: string;
}) {
  const preferInstanceIds: string[] = [];
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: "EX12-019", as: "base" }],
        hand: [{ card, as: "shakamon" }],
        security: ["BT1-009", "BT1-009"],
        deck,
        ...mine,
      },
      1: { battleArea: opponent, deck },
    },
    { ...options, preferInstanceIds },
  );
  if (preferred !== undefined) preferInstanceIds.push(s.perm(preferred).permanentId);
  s.state.memory = 4;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("base").permanentId,
      instanceId: s.inst("shakamon").instanceId,
      useAlternateCost: true,
    }),
  ).toEqual({ ok: true });
  await settle();
  expect(s.state.memory).toBe(0);
  return s;
}

async function opponentUsesOption({
  option = "ST1-16",
  mine = {},
  options = accept,
}: {
  option?: string;
  mine?: SeatSpec;
  options?: SetupEngineOptions;
} = {}) {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: "EX12-019", as: "leaving" }],
        hand: [{ card: "EX12-012", as: "played" }],
        security: ["BT1-009", { card, as: "shakamon", faceUp: true }],
        deck,
        ...mine,
      },
      1: { battleArea: ["ST1-10", "ST2-10", "BT1-080"], hand: [{ card: option, as: "option" }], deck },
    },
    options,
  );
  s.state.turnSeat = 1;
  s.state.memory = 10;
  await s.ready();
  expect(s.engine.applyIntent(1, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({ ok: true });
  await settle();
  return s;
}

it("has the printed identity, colors and keyword", async () => {
  expect(getCardDefinition(card)).toMatchObject({
    nameEn: "Shakamon",
    nameJp: "シャカモン",
    colors: [CardColor.Yellow, CardColor.Green, CardColor.Black],
    level: 7,
    playCost: 15,
    dp: 15000,
    rarity: "SR",
    forms: ["Mega"],
    attributes: ["Vaccine"],
    types: ["Tathāgata", "Tentei Hachibushu", "Shambala", "SW"],
  });
  const s = setupEngine({ 0: { battleArea: [{ card, as: "shakamon" }] } });
  await s.ready();
  expect(observe(s.engine).hasKeyword(s.perm("shakamon"), "Decode")).toBe(true);
});

it.each([
  { first: "ST3-10", second: "BT2-064", legal: true },
  { first: "ST3-10", second: "ST2-10", legal: true },
  { first: "ST1-10", second: "BT2-064", legal: true },
  { first: "ST1-10", second: "ST2-10", legal: true },
  { first: "ST2-10", second: "ST1-10", legal: true },
  { first: "ST3-10", second: "ST1-10", legal: false },
  { first: "BT2-064", second: "ST2-10", legal: false },
  { first: "ST3-10", second: "BT1-080", legal: false },
  { first: "BT1-020", second: "BT2-064", legal: false },
])("DNA digivolves $first with $second for 0 (legal=$legal)", async ({ first, second, legal }) => {
  const s = setupEngine(
    {
      0: {
        battleArea: [
          { card: first, as: "first" },
          { card: second, as: "second" },
        ],
        hand: [{ card, as: "shakamon" }],
        deck,
      },
      1: {},
    },
    decline,
  );
  s.state.memory = 1;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "dnaDigivolve",
      instanceId: s.inst("shakamon").instanceId,
      materialPermanentIds: [s.perm("first").permanentId, s.perm("second").permanentId],
    }).ok,
  ).toBe(legal);
  await settle();
  expect(s.state.memory).toBe(1);
  expect(getTopCards(s, 0)).toEqual(legal ? [card] : [first, second]);
});

it("assembles five differently named cards by [Gokuumon] text or [SW] trait, of any kind, for 9", async () => {
  const materials = ["EX6-024", "BT12-039", "BT26-104", "EX12-071", "EX12-002"];
  const { s, result } = await playByAssembly(card, materials, 9);
  expect(result).toEqual({ ok: true });
  await settle(() => s.state.pendingDecision !== undefined);
  expect(s.state.memory).toBe(0);
  const shakamon = s.state.players[0]!.battleArea[0]!;
  expect(shakamon.topCard.cardId).toBe(card);
  expect(getCardIds(shakamon.stack).toSorted()).toEqual(materials.toSorted());
});

it.each([
  { materials: ["EX6-024", "EX12-029", "EX12-006", "EX12-012", "EX12-022"], reason: "repeated name" },
  { materials: ["EX6-024", "EX12-009", "EX12-006", "EX12-012", "EX12-022"], reason: "TB card" },
  { materials: ["EX6-024", "EX12-006", "EX12-012", "EX12-022"], reason: "missing fifth card" },
])("rejects an Assembly with a $reason", async ({ materials }) => {
  const { s, result } = await playByAssembly(card, materials, 9);
  expect(result.ok).toBe(false);
  await settle();
  expect(s.state.memory).toBe(9);
  expect(s.state.players[0]!.trash).toHaveLength(materials.length);
});

it("returns the chosen Digimon, enters security face up at the bottom and Decodes its level 6", async () => {
  const s = await digivolveIntoShakamon({
    opponent: ["BT1-009", { card: "BT1-020", as: "chosen", under: ["BT1-014"] }],
    preferred: "chosen",
  });
  const [mine, opponent] = s.state.players;
  expect(getTopCards(s, 1)).toEqual(["BT1-009"]);
  expect(opponent!.deck.at(-1)!.cardId).toBe("BT1-020");
  expect(getCardIds(opponent!.trash)).toEqual(["BT1-014"]);
  expect([...mine!.security].map(({ cardId, faceUp }) => ({ cardId, faceUp }))).toEqual([
    { cardId: "BT1-009", faceUp: false },
    { cardId: "BT1-009", faceUp: false },
    { cardId: card, faceUp: true },
  ]);
  expect(getTopCards(s, 0)).toEqual(["EX12-019"]);
});

it("can return its controller's own Digimon", async () => {
  const s = await digivolveIntoShakamon({
    mine: {
      battleArea: [
        { card: "EX12-019", as: "base" },
        { card: "ST1-10", as: "own" },
      ],
    },
    options: { ...accept, declinePrompts: [enterSecurityPrompt] },
    preferred: "own",
  });
  expect(getTopCards(s, 0)).toEqual([card]);
  expect(getTopCards(s, 1)).toEqual(["BT1-009"]);
  expect(s.state.players[0]!.deck.at(-1)!.cardId).toBe("ST1-10");
  expect(getCardIds(s.state.players[0]!.security)).toEqual(["BT1-009", "BT1-009"]);
});

it("stays in the deck instead of entering security when it returns itself", async () => {
  const s = await digivolveIntoShakamon({ preferred: "base" });
  const mine = s.state.players[0]!;
  expect(getTopCards(s, 0)).toEqual(["EX12-019"]);
  expect(mine.deck.at(-1)!.cardId).toBe(card);
  expect(getCardIds(mine.security)).toEqual(["BT1-009", "BT1-009"]);
});

it("keeps every Digimon in place when the player declines both halves", async () => {
  const s = await digivolveIntoShakamon({ options: decline });
  expect(getTopCards(s, 0)).toEqual([card]);
  expect(getTopCards(s, 1)).toEqual(["BT1-009"]);
  expect(getCardIds(s.state.players[0]!.security)).toEqual(["BT1-009", "BT1-009"]);
});

it.each([
  { option: "ST1-16", zone: "trash" },
  { option: "BT2-102", zone: "deck" },
] as const)("plays a Digimon from the hand when the opponent's $option removes yours", async ({ option, zone }) => {
  const s = await opponentUsesOption({
    option,
    mine: { battleArea: [{ card: "EX12-019", as: "leaving", suspended: true }] },
  });
  const mine = s.state.players[0]!;
  expect(getTopCards(s, 0)).toEqual(["EX12-012"]);
  expect(getCardIds(mine.security)).toEqual(["BT1-009"]);
  expect(getCardIds(mine.trash)).toContain(card);
  expect(getCardIds(mine[zone])).toContain("EX12-019");
  expect(mine.hand).toHaveLength(0);
});

it("can play the very Digimon that was returned to the hand", async () => {
  const s = await opponentUsesOption({
    option: "ST2-16",
    mine: { battleArea: [{ card: "EX12-015", as: "leaving" }], hand: [] },
  });
  expect(getTopCards(s, 0)).toEqual(["EX12-015"]);
  expect(s.state.players[0]!.hand).toHaveLength(0);
  expect(getCardIds(s.state.players[0]!.trash)).toEqual([card]);
});

it("plays a Digimon when a DigiXros places yours under another card", async () => {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: "EX12-012", as: "material" }],
        hand: [{ card: "EX12-029", as: "sagomon" }, "EX12-006"],
        security: ["BT1-009", { card, as: "shakamon", faceUp: true }],
        deck,
      },
      1: { deck },
    },
    accept,
  );
  s.state.memory = 5;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "playCard",
      instanceId: s.inst("sagomon").instanceId,
      digiXros: { materialInstanceIds: [s.inst("material").instanceId] },
    }),
  ).toEqual({ ok: true });
  await settle();
  expect(getTopCards(s, 0)).toEqual(["EX12-029", "EX12-006"]);
  expect(getCardIds(s.state.players[0]!.battleArea[0]!.stack)).toEqual(["EX12-012"]);
  expect(getCardIds(s.state.players[0]!.trash)).toEqual([card]);
});

it("plays a Digimon when an opponent's effect places yours under another card", async () => {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: "EX12-019", as: "leaving" }, "BT1-020"],
        hand: ["EX12-012"],
        security: ["BT1-009", { card, as: "shakamon", faceUp: true }],
        deck,
      },
      1: { hand: [{ card: "EX10-056", as: "bagramon" }], deck },
    },
    accept,
  );
  s.state.turnSeat = 1;
  s.state.memory = 10;
  await s.ready();
  expect(s.engine.applyIntent(1, { type: "playCard", instanceId: s.inst("bagramon").instanceId })).toEqual({
    ok: true,
  });
  await settle();
  expect(getTopCards(s, 0)).toEqual(["BT1-020", "EX12-012"]);
  expect(getCardIds(s.state.players[0]!.security)).toEqual(["BT1-009"]);
});

it.each([
  {
    reason: "it is face down",
    mine: { security: [card] },
  },
  {
    reason: "the Digimon that left has neither [Gokuumon] in text nor the [SW] trait",
    mine: { battleArea: ["EX12-065"] },
  },
  { reason: "the player declines", options: decline },
])("stays in security when $reason", async ({ mine, options }) => {
  const s = await opponentUsesOption({ mine, options });
  const player = s.state.players[0]!;
  expect(getCardIds(player.security)).toContain(card);
  expect(getTopCards(s, 0)).not.toContain("EX12-012");
  expect(player.trash).toHaveLength(1);
});

it("can be trashed without playing a level 6, a Tamer, an Option or a level 5 outside the filter", async () => {
  const hand = ["EX12-034", "BT26-104", "EX12-071", "EX12-031"];
  const s = await opponentUsesOption({ mine: { hand } });
  const player = s.state.players[0]!;
  expect(getTopCards(s, 0)).toEqual([]);
  expect(getCardIds(player.hand)).toEqual(hand);
  expect(getCardIds(player.trash)).toEqual(["EX12-019", card]);
});

it("does not react when its controller's own effect removes the Digimon", async () => {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: "EX12-019", as: "leaving" }, { card: "BT26-104" }],
        hand: [{ card: "BT7-107", as: "option" }, "EX12-012"],
        breeding: { card: "BT3-089" },
        security: [{ card, faceUp: true }],
        deck,
      },
      1: { deck },
    },
    accept,
  );
  s.state.memory = 5;
  await s.ready();
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({ ok: true });
  await settle();
  expect(getTopCards(s, 0)).toEqual(["BT26-104"]);
  expect(getCardIds(s.state.players[0]!.security)).toEqual([card]);
});

it.each([
  { side: "its controller's", seat: 0, played: true },
  { side: "the opponent's", seat: 1, played: false },
] as const)(
  "reacts during its controller's turn to $side SW Digimon lost in battle: $played",
  async ({ seat, played }) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: seat === 0 ? "EX12-012" : "BT1-080", as: "attacker" }],
          hand: ["EX12-006"],
          security: [{ card, faceUp: true }],
          deck,
        },
        1: { battleArea: [{ card: seat === 0 ? "BT1-080" : "EX12-012", as: "defender", suspended: true }], deck },
      },
      accept,
    );
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "permanent", permanentId: s.perm("defender").permanentId },
      }),
    ).toEqual({ ok: true });
    await settle(() => !observe(s.engine).isAttacking() && !s.state.pendingDecision);
    expect(getTopCards(s, 0)).toEqual([played ? "EX12-006" : "BT1-080"]);
    expect(getCardIds(s.state.players[0]!.security)).toEqual(played ? [] : [card]);
  },
);

it("lets each face-up copy play one Digimon, including by [Gokuumon] text alone", async () => {
  const s = await opponentUsesOption({
    mine: {
      battleArea: [{ card: "EX6-024", as: "leaving" }],
      hand: ["BT12-039", "EX12-006", "EX12-012"],
      security: [
        { card, faceUp: true },
        { card, faceUp: true },
      ],
    },
  });
  expect(getTopCards(s, 0)).toHaveLength(2);
  expect(s.state.players[0]!.hand).toHaveLength(1);
  expect(s.state.players[0]!.security).toHaveLength(0);
});

it("can play a level 5 that only names [Gokuumon]", async () => {
  const s = await opponentUsesOption({ mine: { hand: ["BT12-039"] } });
  expect(getTopCards(s, 0)).toEqual(["BT12-039"]);
});

it("Decode ignores cards above level 6 and cards without [Gokuumon] text or the [SW] trait", async () => {
  const s = await opponentUsesOption({
    mine: { battleArea: [{ card, as: "leaving", under: ["EX12-065", card, "EX6-024"] }], security: [] },
  });
  expect(getTopCards(s, 0)).toEqual(["EX6-024"]);
});
