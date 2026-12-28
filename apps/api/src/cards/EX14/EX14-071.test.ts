import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { EffectTiming } from "@aegis/shared/schema/enums";
import "#api/cards/index";
import { advance } from "#api/engine/testkit/advance";
import { settle, setupEngine, type SetupEngineOptions } from "#api/engine/testkit/harness";
import type { BoardSpec } from "#api/engine/scenario/types";

const card = "EX14-071";
const lucemon = "EX14-020";
const chaosMode = "EX14-051";
const accepting = { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true };

function prepare(board: BoardSpec, options: SetupEngineOptions = accepting, turnSeat: 0 | 1 = 0) {
  const s = setupEngine(board, options);
  s.state.memory = 5;
  s.state.turnSeat = turnSeat;
  return s;
}

type Setup = ReturnType<typeof prepare>;
const fieldIds = (s: Setup) => s.state.players[0]!.battleArea.map(({ topCard }) => topCard.cardId);

async function attackPlayer(s: Setup, seat: 0 | 1 = 0) {
  await s.ready();
  expect(
    s.engine.applyIntent(seat, {
      type: "attack",
      attackerPermanentId: s.perm("attacker").permanentId,
      target: { kind: "player" },
    }),
  ).toEqual({ ok: true });
  await settle(() => s.perm("attacker").isSuspended && !s.state.pendingDecision);
}

it("Tsukasa Kagura matches the printed identity", () => {
  expect(getCardDefinition(card)).toMatchObject({
    nameEn: "Tsukasa Kagura",
    nameJp: "神楽司",
    colors: ["Purple", "Yellow"],
    kinds: ["Tamer"],
    playCost: 4,
    types: ["Pride", "DATA SQUAD"],
    rarity: "R",
  });
});

it.each<{ field: string; own: BoardSpec[0]; opponent?: BoardSpec[1]; cost: number }>([
  { field: "a Lucemon in the battle area", own: { battleArea: [lucemon] }, cost: 2 },
  { field: "a Lucemon in the breeding area", own: { breeding: lucemon }, cost: 2 },
  { field: "a Digi-Egg with Lucemon in its text", own: { breeding: "EX10-004" }, cost: 2 },
  { field: "an unrelated Digimon", own: { battleArea: ["BT1-020"] }, cost: 4 },
  { field: "Lucemon only under a Digimon", own: { battleArea: [{ card: "BT1-020", under: [lucemon] }] }, cost: 4 },
  { field: "only an opposing Lucemon", own: {}, opponent: { battleArea: [lucemon] }, cost: 4 },
])("Tsukasa costs $cost to play with $field", async ({ own, opponent, cost }) => {
  const s = prepare({ 0: { ...own, hand: [{ card, as: "tsukasa" }] }, 1: opponent ?? {} });
  await s.ready();
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("tsukasa").instanceId })).toEqual({ ok: true });
  await settle(() => fieldIds(s).includes(card));
  expect(s.state.memory).toBe(5 - cost);
});

it("Tsukasa adds her discount to the discount from Lucemon's Main effect", async () => {
  const s = prepare({ 0: { battleArea: [{ card: lucemon, as: "lucemon" }], hand: [card] } });
  await s.ready();
  await advance(s.engine).fire(EffectTiming.OnDeclaration, s.perm("lucemon"));
  expect(fieldIds(s)).toEqual([lucemon, card]);
  expect(s.state.memory).toBe(5);
});

it.each(["hand", "trash"] as const)(
  "Tsukasa suspends when Lucemon attacks to digivolve it from the %s for 2 less",
  async (zone) => {
    const s = prepare({
      0: {
        battleArea: [
          { card, as: "tsukasa" },
          { card: lucemon, as: "attacker" },
        ],
        [zone]: ["BT1-020", chaosMode],
      },
      1: { security: ["BT1-010"] },
    });
    await attackPlayer(s);
    expect(s.perm("tsukasa").isSuspended).toBe(true);
    expect(s.perm("attacker").topCard.cardId).toBe(chaosMode);
    expect(s.state.memory).toBe(2);
  },
);

it("Tsukasa can digivolve a Lucemon that is not attacking", async () => {
  const preferInstanceIds: string[] = [];
  const s = prepare(
    {
      0: {
        battleArea: [
          { card, as: "tsukasa" },
          { card: lucemon, as: "attacker" },
          { card: "EX10-013", as: "ally" },
        ],
        trash: [chaosMode],
      },
      1: { security: ["BT1-010"] },
    },
    { ...accepting, preferInstanceIds },
  );
  preferInstanceIds.push(s.perm("ally").permanentId, s.perm("ally").topCard.instanceId);
  await attackPlayer(s);
  expect(s.perm("ally").topCard.cardId).toBe(chaosMode);
  expect(s.perm("attacker").topCard.cardId).toBe(lucemon);
});

it("Tsukasa ignores an attack by a Digimon without Lucemon in its name", async () => {
  const s = prepare({
    0: {
      battleArea: [
        { card, as: "tsukasa" },
        { card: "BT1-020", as: "attacker" },
        { card: lucemon, as: "lucemon" },
      ],
      trash: [chaosMode],
    },
    1: { security: ["BT1-010"] },
  });
  await attackPlayer(s);
  expect(s.perm("tsukasa").isSuspended).toBe(false);
  expect(s.perm("lucemon").topCard.cardId).toBe(lucemon);
  expect(s.state.memory).toBe(5);
});

it("Tsukasa ignores an opposing Lucemon that attacks on the opponent's turn", async () => {
  const s = prepare(
    {
      0: {
        battleArea: [
          { card, as: "tsukasa" },
          { card: lucemon, as: "lucemon" },
        ],
        trash: [chaosMode],
        security: ["BT1-010"],
      },
      1: { battleArea: [{ card: lucemon, as: "attacker" }] },
    },
    accepting,
    1,
  );
  await attackPlayer(s, 1);
  expect(s.perm("tsukasa").isSuspended).toBe(false);
  expect(s.perm("lucemon").topCard.cardId).toBe(lucemon);
});

it.each([
  { state: "the player refuses", suspended: false, options: { autoDeclineOptional: true } },
  { state: "Tsukasa is already suspended", suspended: true, options: accepting },
])("Lucemon does not digivolve when $state", async ({ suspended, options }) => {
  const s = prepare(
    {
      0: {
        battleArea: [
          { card, as: "tsukasa", suspended },
          { card: lucemon, as: "attacker" },
        ],
        trash: [chaosMode],
      },
      1: { security: ["BT1-010"] },
    },
    options,
  );
  await attackPlayer(s);
  expect(s.perm("tsukasa").isSuspended).toBe(suspended);
  expect(s.perm("attacker").topCard.cardId).toBe(lucemon);
  expect(s.state.memory).toBe(5);
});

it("Tsukasa plays herself from security for free", async () => {
  const s = prepare({ 0: { security: [{ card, as: "security", faceUp: true }], deck: ["BT1-010"] } });
  await s.ready();
  await advance(s.engine).fireForInstance(EffectTiming.Security, s.inst("security"));
  expect(fieldIds(s)).toEqual([card]);
  expect(s.state.memory).toBe(5);
});
