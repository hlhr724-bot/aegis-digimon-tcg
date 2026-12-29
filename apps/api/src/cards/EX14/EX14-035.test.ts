import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import fixture from "#api/engine/scenarios/blocker-text-digivolution.fixture";
import { advance } from "#api/engine/testkit/advance";
import { setupEngine, settle } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import { setupScenario } from "#api/engine/testkit/scenario";
import "#api/cards/index";

const card = "EX14-035";

it("Enbarrmon digivolves for 3 on a black level 4 with Blocker, deletes only the level 4 and gains DP for the turn", async () => {
  const s = setupScenario(fixture, { autoSelectCards: true });
  const turn = s.engine.runOneTurn();
  const flow = advance(s.engine);
  await flow.waitForMainPhase(0);
  const base = s.perm("base");
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: base.permanentId,
      instanceId: s.inst("enbarrmon").instanceId,
      useAlternateCost: true,
    }),
  ).toEqual({ ok: true });
  await settle();
  expect(s.state.pendingDecision).toBeUndefined();
  expect(s.state.memory).toBe(2);
  expect(base.topCard.cardId).toBe(card);
  expect(base.stack.map(({ cardId }) => cardId)).toEqual(["BT2-055", "BT2-058"]);
  expect(getCardDefinition(card)).toMatchObject({
    nameEn: "Enbarrmon",
    colors: ["Black", "Purple"],
    level: 5,
    dp: 8000,
    types: ["Undead", "Titan", "TS"],
    attributes: ["Data"],
  });
  for (const keyword of ["Blocker", "Retaliation"]) {
    expect(observe(s.engine).hasKeyword(base, keyword)).toBe(true);
  }
  expect(s.state.players[1]!.trash.map(({ cardId }) => cardId)).toEqual(["BT1-014"]);
  expect(s.state.players[1]!.battleArea.map((p) => p.topCard.cardId)).toEqual(["BT1-020"]);
  expect(base.currentDP).toBe(11000);
  flow.endMainPhaseIfOpen(0);
  await turn;
  expect(base.currentDP).toBe(8000);
});

it.each([
  { base: "EX9-051", alternate: true, cost: 3 },
  { base: "BT2-056", alternate: true, cost: 4 },
  { base: "BT2-072", alternate: true, cost: 4 },
  { base: "BT2-061", alternate: true, cost: undefined },
  { base: "BT2-056", alternate: false, cost: 4 },
  { base: "BT2-072", alternate: false, cost: 4 },
  { base: "BT1-014", alternate: false, cost: undefined },
])(
  "Enbarrmon checks $base for the printed evolution cost (alternate=$alternate)",
  async ({ base, alternate, cost }) => {
    const s = setupEngine({
      0: { breeding: { card: base, as: "base" }, hand: [{ card, as: "evolution" }], deck: ["BT1-009"] },
    });
    s.state.memory = 5;
    await s.ready();
    const host = s.perm("base");
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        instanceId: s.inst("evolution").instanceId,
        permanentId: host.permanentId,
        useAlternateCost: alternate,
      }).ok,
    ).toBe(cost !== undefined);
    await settle();
    expect(s.state.memory).toBe(5 - (cost ?? 0));
    expect(host.topCard.cardId).toBe(cost === undefined ? base : card);
  },
);

it("playing Enbarrmon boosts a different Digimon even without a legal deletion target", async () => {
  const s = setupEngine(
    {
      0: { battleArea: [{ card: "BT1-009", as: "ally" }], hand: [{ card, as: "play" }] },
      1: { battleArea: ["BT1-020", "BT1-085"] },
    },
    { autoSelectCards: true },
  );
  s.state.memory = 8;
  await s.ready();
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("play").instanceId })).toEqual({ ok: true });
  await settle();
  expect(s.state.memory).toBe(0);
  expect(s.state.players[1]!.battleArea).toHaveLength(2);
  expect(s.perm("ally").currentDP).toBe(6000);
  expect(s.state.players[0]!.battleArea[1]!.currentDP).toBe(8000);
});

it("only an allied Digimon suspending on the opponent's turn trashes their top security once from an inherited source", async () => {
  const s = setupEngine({
    0: {
      battleArea: [
        { card: "BT2-079", as: "host", under: [card] },
        { card: "BT1-009", as: "ally" },
        { card: "BT1-085", as: "tamer" },
      ],
    },
    1: { battleArea: [{ card: "BT1-014", as: "opponent" }], security: ["ST1-16", "BT1-010", "BT1-011"] },
  });
  await s.ready();
  const { verb } = advance(s.engine);
  const opponent = s.state.players[1]!;
  await verb.suspend([s.perm("ally").permanentId]);
  await verb.unsuspend([s.perm("ally").permanentId]);
  s.state.turnSeat = 1;
  await verb.suspend([s.perm("opponent").permanentId, s.perm("tamer").permanentId]);
  expect(opponent.security).toHaveLength(3);
  await verb.suspend([s.perm("ally").permanentId]);
  expect(opponent.security.map(({ cardId }) => cardId)).toEqual(["BT1-010", "BT1-011"]);
  await verb.suspend([s.perm("host").permanentId]);
  await settle();
  expect(opponent.trash.map(({ cardId }) => cardId)).toEqual(["ST1-16"]);
  expect(s.state.pendingDecision).toBeUndefined();
});
