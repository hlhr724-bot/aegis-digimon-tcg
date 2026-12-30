import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { CardColor } from "@aegis/shared/schema/enums";
import { advance } from "#api/engine/testkit/advance";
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

const card = "EX14-061";
const accept = { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true, autoChooseOption: true };
const decline = { autoDeclineOptional: true, autoSelectCards: true, autoOrderTriggers: true };
const deck = ["BT1-009", "BT1-009", "BT1-009"];
const tribe = ["EX12-009", "EX12-020", "EX12-061", "EX12-031", "EX12-065"];

function getTopCards(s: EngineSetup, seat: 0 | 1) {
  return s.state.players[seat]!.battleArea.map(({ topCard }) => topCard.cardId);
}

function digivolve(s: EngineSetup, useAlternateCost = true) {
  return s.engine.applyIntent(0, {
    type: "digivolve",
    permanentId: s.perm("base").permanentId,
    instanceId: s.inst("enmamon").instanceId,
    useAlternateCost,
  });
}

async function attackIntoPlayedGreymon(mine: SeatSpec, options: SetupEngineOptions = accept) {
  const s = setupEngine(
    {
      0: { deck, trash: [{ card, as: "enmamon" }], ...mine },
      1: { deck, security: ["BT3-011", "BT1-009"] },
    },
    options,
  );
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "attack",
      attackerPermanentId: s.perm("attacker").permanentId,
      target: { kind: "player" },
    }),
  ).toEqual({ ok: true });
  await settle(() => !observe(s.engine).isAttacking() && !s.state.pendingDecision);
  return s;
}

it("has the printed identity, colors and keywords", async () => {
  expect(getCardDefinition(card)).toMatchObject({
    nameEn: "Enmamon",
    nameJp: "エンマモン",
    colors: [CardColor.Purple, CardColor.Red, CardColor.Blue],
    level: 7,
    playCost: 15,
    dp: 15000,
    rarity: "SR",
    forms: ["Mega"],
    attributes: ["Virus"],
    types: ["Demon Lord", "Tentei Hachibushu", "Shambala", "TB"],
  });
  const s = setupEngine({ 0: { battleArea: [{ card, as: "enmamon" }] } });
  await s.ready();
  for (const keyword of ["Rush", "Progress", "Decode"]) {
    expect(observe(s.engine).hasKeyword(s.perm("enmamon"), keyword)).toBe(true);
  }
});

it.each([
  { first: "BT3-089", second: "ST1-10", legal: true },
  { first: "BT3-089", second: "ST2-10", legal: true },
  { first: "ST3-10", second: "ST1-10", legal: true },
  { first: "ST3-10", second: "ST2-10", legal: true },
  { first: "BT3-089", second: "ST3-10", legal: false },
  { first: "ST1-10", second: "ST2-10", legal: false },
  { first: "BT3-089", second: "BT1-020", legal: false },
])("DNA digivolves $first with $second for 0 (legal=$legal)", async ({ first, second, legal }) => {
  const s = setupEngine(
    {
      0: {
        battleArea: [
          { card: first, as: "first" },
          { card: second, as: "second" },
        ],
        hand: [{ card, as: "enmamon" }],
        deck,
      },
      1: { battleArea: ["BT1-020"] },
    },
    accept,
  );
  s.state.memory = 1;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "dnaDigivolve",
      instanceId: s.inst("enmamon").instanceId,
      materialPermanentIds: [s.perm("first").permanentId, s.perm("second").permanentId],
    }).ok,
  ).toBe(legal);
  await settle();
  expect(s.state.memory).toBe(1);
  expect(getTopCards(s, 0)).toEqual(legal ? [card] : [first, second]);
  expect(getTopCards(s, 1)).toEqual(legal ? [] : ["BT1-020"]);
});

it("assembles five differently named TB cards, including an Option, for 9 and can attack at once", async () => {
  const materials = ["EX12-009", "BT26-104", "EX12-070", "EX12-004", "EX12-065"];
  const { s, result } = await playByAssembly(card, materials, 9);
  expect(result).toEqual({ ok: true });
  await settle();
  expect(s.state.memory).toBe(0);
  const enmamon = s.state.players[0]!.battleArea[0]!;
  expect(enmamon.topCard.cardId).toBe(card);
  expect(enmamon.stack.map(({ cardId }) => cardId).toSorted()).toEqual(materials.toSorted());
  expect(
    s.engine.applyIntent(0, {
      type: "attack",
      attackerPermanentId: enmamon.permanentId,
      target: { kind: "player" },
    }),
  ).toEqual({ ok: true });
});

it.each([
  { materials: [...tribe.slice(0, 4), "EX12-009"], reason: "repeated name" },
  { materials: [...tribe.slice(0, 4), "BT1-009"], reason: "card without TB" },
  { materials: tribe.slice(0, 4), reason: "four cards" },
])("rejects an Assembly with a $reason", async ({ materials }) => {
  const { s, result } = await playByAssembly(card, materials, 9);
  expect(result.ok).toBe(false);
  await settle();
  expect(s.state.memory).toBe(9);
  expect(s.state.players[0]!.trash).toHaveLength(materials.length);
});

it("returns only the chosen Digimon to the bottom of its owner's deck when digivolving", async () => {
  const preferInstanceIds: string[] = [];
  const s = setupEngine(
    {
      0: { battleArea: [{ card: "EX12-065", as: "base" }], hand: [{ card, as: "enmamon" }], deck },
      1: { battleArea: ["BT1-009", { card: "BT1-020", as: "chosen", under: ["BT1-014"] }], deck },
    },
    { ...accept, preferInstanceIds },
  );
  preferInstanceIds.push(s.perm("chosen").permanentId);
  s.state.memory = 4;
  await s.ready();
  expect(digivolve(s)).toEqual({ ok: true });
  await settle();
  const opponent = s.state.players[1]!;
  expect(s.state.memory).toBe(0);
  expect(getTopCards(s, 1)).toEqual(["BT1-009"]);
  expect(opponent.deck.at(-1)!.cardId).toBe("BT1-020");
  expect(opponent.trash.map(({ cardId }) => cardId)).toEqual(["BT1-014"]);
});

it("deletes every lowest DP Digimon when the chosen Digimon can't return to the deck", async () => {
  const preferInstanceIds: string[] = [];
  const s = setupEngine(
    {
      0: { battleArea: [{ card: "EX12-065", as: "base" }], hand: [{ card, as: "enmamon" }], deck },
      1: { battleArea: [{ card: "BT11-060", as: "protected" }, { card: "ED01-05" }, "BT1-020", "BT1-085"], deck },
    },
    { ...accept, preferInstanceIds },
  );
  preferInstanceIds.push(s.perm("protected").permanentId);
  s.state.memory = 4;
  await s.ready();
  expect(digivolve(s)).toEqual({ ok: true });
  await settle();
  expect(getTopCards(s, 1)).toEqual(["BT1-020", "BT1-085"]);
  expect(s.state.players[1]!.deck).toHaveLength(3);
});

it("Decode plays a TB level 6 or lower from its own stack, then On Deletion returns a Digimon", async () => {
  const s = setupEngine(
    {
      0: { battleArea: [{ card, as: "enmamon", under: ["BT3-089", card, "EX12-065"] }], deck },
      1: { battleArea: ["BT1-020"], deck },
    },
    accept,
  );
  await s.ready();
  await advance(s.engine).verb.deletePermanent([s.perm("enmamon").permanentId], "byEffect");
  await settle();
  expect(getTopCards(s, 0)).toEqual(["EX12-065"]);
  expect(getTopCards(s, 1)).toEqual([]);
  expect(s.state.players[1]!.deck.at(-1)!.cardId).toBe("BT1-020");
  expect(s.state.players[0]!.trash.map(({ cardId }) => cardId).toSorted()).toEqual(["BT3-089", card, card].toSorted());
});

it("Decode does not activate in battle, but On Deletion does", async () => {
  const s = setupEngine(
    {
      0: { battleArea: [{ card, as: "enmamon", under: ["EX12-065"] }], deck },
      1: { battleArea: ["BT1-020"], deck },
    },
    accept,
  );
  await s.ready();
  await advance(s.engine).verb.deletePermanent([s.perm("enmamon").permanentId], "byBattle");
  await settle();
  expect(getTopCards(s, 0)).toEqual([]);
  expect(getTopCards(s, 1)).toEqual([]);
});

it("digivolves a TB Digimon from the trash for free when a security effect plays an opponent's Digimon", async () => {
  const s = await attackIntoPlayedGreymon({ battleArea: [{ card: "EX12-065", as: "attacker" }] });
  expect(getTopCards(s, 0)).toEqual([card]);
  expect(s.perm("attacker").stack.map(({ cardId }) => cardId)).toEqual(["EX12-065"]);
  expect(s.state.players[0]!.trash).toHaveLength(0);
  expect(s.state.memory).toBe(0);
  expect(getTopCards(s, 1)).toEqual([]);
  expect(s.state.players[1]!.deck.at(-1)!.cardId).toBe("BT3-011");
});

it.each([
  {
    reason: "another Enmamon is in play",
    mine: { battleArea: [{ card: "EX12-065", as: "attacker" }, card] },
    options: accept,
  },
  { reason: "the player declines", mine: { battleArea: [{ card: "EX12-065", as: "attacker" }] }, options: decline },
  {
    reason: "the level 6 has no TB trait",
    mine: { battleArea: [{ card: "ST1-10", as: "attacker" }] },
    options: accept,
  },
  {
    reason: "the TB Digimon is level 5",
    mine: { battleArea: [{ card: "EX12-063", as: "attacker" }] },
    options: accept,
  },
])("stays in the trash when $reason", async ({ mine, options }) => {
  const s = await attackIntoPlayedGreymon(mine, options);
  expect(s.state.players[0]!.trash.map(({ cardId }) => cardId)).toEqual([card]);
  expect(getTopCards(s, 1)).toEqual(["BT3-011"]);
});

it("uses only one of two copies in the trash", async () => {
  const s = await attackIntoPlayedGreymon({
    battleArea: [{ card: "EX12-065", as: "attacker" }, "EX12-036"],
    trash: [card, card],
  });
  expect(getTopCards(s, 0).toSorted()).toEqual(["EX12-036", card].toSorted());
  expect(s.state.players[0]!.trash.map(({ cardId }) => cardId)).toEqual([card]);
});

it.each([true, false])(
  "reacts on the opponent's turn only to a digivolution by an effect (byEffect=%s)",
  async (byEffect) => {
    const s = setupEngine(
      {
        0: { battleArea: ["EX12-065"], trash: [card], security: 3, deck },
        1: {
          battleArea: [{ card: "EX5-047", as: "leomon" }],
          hand: [{ card: "BT9-063", as: "loader" }],
          deck,
        },
      },
      accept,
    );
    s.state.turnSeat = 1;
    s.state.memory = 5;
    await s.ready();
    const permanentId = s.perm("leomon").permanentId;
    expect(
      s.engine.applyIntent(
        1,
        byEffect
          ? { type: "attack", attackerPermanentId: permanentId, target: { kind: "player" } }
          : { type: "digivolve", permanentId, instanceId: s.inst("loader").instanceId },
      ),
    ).toEqual({ ok: true });
    await settle(() => !observe(s.engine).isAttacking() && !s.state.pendingDecision);
    expect(getTopCards(s, 0)).toEqual([byEffect ? card : "EX12-065"]);
    expect(getTopCards(s, 1)).toEqual(byEffect ? [] : ["BT9-063"]);
    expect(s.state.players[0]!.security).toHaveLength(3);
  },
);

it("does not react when the opponent plays a Digimon from the hand", async () => {
  const s = setupEngine(
    {
      0: { battleArea: ["EX12-065"], trash: [card], deck },
      1: { hand: [{ card: "BT1-009", as: "played" }], deck },
    },
    accept,
  );
  s.state.turnSeat = 1;
  s.state.memory = 5;
  await s.ready();
  expect(s.engine.applyIntent(1, { type: "playCard", instanceId: s.inst("played").instanceId })).toEqual({ ok: true });
  await settle();
  expect(getTopCards(s, 0)).toEqual(["EX12-065"]);
  expect(getTopCards(s, 1)).toEqual(["BT1-009"]);
});
