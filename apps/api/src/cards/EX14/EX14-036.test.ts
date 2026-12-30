import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import fixture from "#api/engine/scenarios/blocker-dna-protection.fixture";
import { advance } from "#api/engine/testkit/advance";
import { playByAssembly } from "#api/engine/testkit/assembly";
import { finishTurnLoop } from "#api/engine/testkit/finishTurnLoop";
import { type EngineSetup, setupEngine, settle } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import { setupScenario } from "#api/engine/testkit/scenario";
import "#api/cards/index";

const card = "EX14-036";
const accept = { autoSelectCards: true, autoAcceptOptional: true, autoChooseOption: true };

function digivolveByDna(s: EngineSetup) {
  return s.engine.applyIntent(0, {
    type: "dnaDigivolve",
    instanceId: s.inst("combined").instanceId,
    materialPermanentIds: [s.perm("knight").permanentId, s.perm("mount").permanentId],
  });
}

it("DNA stacks both lines for free, deletes the highest level, and pays both Blocker costs with distinct expiry windows", async () => {
  const s = setupScenario(fixture, accept);
  const flow = advance(s.engine);
  const loop = s.engine.startTurnLoop();
  try {
    await flow.waitForMainPhase(0);
    const hand = s.state.players[0]!.hand.length;
    expect(digivolveByDna(s)).toEqual({ ok: true });
    await settle();
    const host = s.state.players[0]!.battleArea[0]!;
    expect(s.state.players[0]!.battleArea).toHaveLength(1);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(s.state.memory).toBe(3);
    expect(s.state.players[0]!.hand).toHaveLength(hand);
    expect(host.topCard.cardId).toBe(card);
    expect(host.stack.map(({ cardId }) => cardId)).toEqual(["BT2-058", "EX14-035", "BT2-060", "BT3-075"]);
    expect(getCardDefinition(card)).toMatchObject({
      nameEn: "Craniamon + Enbarrmon",
      types: ["Holy Warrior", "Royal Knight", "TS"],
      colors: ["Black", "Purple"],
      level: 7,
      dp: 14000,
      attributes: ["Vaccine"],
    });
    const view = observe(s.engine);
    for (const keyword of ["Blocker", "Reboot", "Execute"]) {
      expect(view.hasKeyword(host, keyword)).toBe(true);
    }
    const opponent = s.state.players[1]!;
    expect(opponent.trash.map(({ cardId }) => cardId)).toEqual(["BT1-025"]);
    expect(opponent.security).toHaveLength(3);
    expect(view.isRestricted(host, "beAffected")).toBe(true);
    expect(host.isSuspended).toBe(false);
    expect(host.currentDP).toBe(17000);
    expect(await flow.verb.deletePermanent([host.permanentId], "byBattle")).toBe(0);
    await flow.verb.suspend([host.permanentId]);
    expect(host.isSuspended).toBe(true);
    expect(host.currentDP).toBe(17000);
    flow.endMainPhaseIfOpen(0);
    await flow.waitForMainPhase(1);
    expect(host.isSuspended).toBe(false);
    expect(host.currentDP).toBe(14000);
    expect(view.isRestricted(host, "beDeleted")).toBe(false);
    flow.verb.enterEffectResolution(1, ["Option"]);
    expect(await flow.verb.deletePermanent([host.permanentId], "byEffect")).toBe(0);
    flow.verb.leaveEffectResolution();
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => view.blockingSeat() === 0);
    expect(s.engine.applyIntent(0, { type: "declareBlock", blockerPermanentId: host.permanentId })).toEqual({
      ok: true,
    });
    await settle(() => !view.isAttacking() && !s.state.pendingDecision);
    expect(opponent.battleArea).toHaveLength(0);
    expect(opponent.security.map(({ cardId }) => cardId)).toEqual(["BT1-010", "BT1-011"]);
    expect(host.currentDP).toBe(17000);
    expect(host.isSuspended).toBe(false);
    flow.endMainPhaseIfOpen(1);
    await flow.waitForMainPhase(0);
    expect(view.isRestricted(host, "beAffected")).toBe(false);
    expect(view.isRestricted(host, "beDeleted")).toBe(true);
    expect(host.currentDP).toBe(17000);
    flow.endMainPhaseIfOpen(0);
    await flow.waitForMainPhase(1);
    expect(view.isRestricted(host, "beDeleted")).toBe(false);
    expect(host.currentDP).toBe(14000);
  } finally {
    await finishTurnLoop({ setup: s, loop });
  }
});

it.each([
  { knight: "BT27-070", mount: "EX14-035", legal: true },
  { knight: "EX14-036", mount: "EX14-035", legal: false },
  { knight: "BT2-079", mount: "EX14-035", legal: false },
  { knight: "BT3-075", mount: "EX14-036", legal: false },
])("DNA checks level and name on $knight and exact name on $mount", async ({ knight, mount, legal }) => {
  const s = setupEngine(
    {
      0: {
        battleArea: [
          { card: knight, as: "knight" },
          { card: mount, as: "mount" },
        ],
        hand: [{ card, as: "combined" }],
        deck: ["BT1-009"],
      },
    },
    { autoDeclineOptional: true, autoSelectCards: true },
  );
  s.state.memory = 3;
  await s.ready();
  expect(digivolveByDna(s).ok).toBe(legal);
  await settle();
  expect(s.state.memory).toBe(3);
  expect(s.state.players[0]!.battleArea.map((p) => p.topCard.cardId)).toEqual(legal ? [card] : [knight, mount]);
});

it("Assembly pays 8 from hand with both exact names in trash, deletes just one tied highest level and may decline immunity", async () => {
  const s = setupEngine(
    {
      0: {
        hand: [{ card, as: "combined" }],
        trash: [
          { card: "BT3-075", as: "knight" },
          { card: "EX14-035", as: "mount" },
        ],
      },
      1: { battleArea: ["BT1-009", "BT1-025", "BT2-079"] },
    },
    { autoDeclineOptional: true, autoSelectCards: true },
  );
  s.state.memory = 10;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "playCard",
      instanceId: s.inst("combined").instanceId,
      assembly: { materialInstanceIds: [s.inst("knight").instanceId, s.inst("mount").instanceId] },
    }),
  ).toEqual({ ok: true });
  await settle();
  expect(s.state.pendingDecision).toBeUndefined();
  expect(s.state.memory).toBe(2);
  const host = s.state.players[0]!.battleArea[0]!;
  expect(host.stack.map(({ cardId }) => cardId)).toEqual(["EX14-035", "BT3-075"]);
  expect(s.state.players[0]!.trash).toHaveLength(0);
  const opponent = s.state.players[1]!;
  expect(opponent.trash).toHaveLength(1);
  expect(["BT1-025", "BT2-079"]).toContain(opponent.trash[0]!.cardId);
  expect(observe(s.engine).isRestricted(host, "beAffected")).toBe(false);
  expect(host.isSuspended).toBe(false);
  expect(host.currentDP).toBe(14000);
});

it.each([["BT27-070", "EX14-035"], ["BT3-075", "EX14-036"], ["BT3-075"]])(
  "Assembly rejects an incomplete or inexact pair starting with %s",
  async (...materials) => {
    const { s, result } = await playByAssembly(card, materials, 10);
    expect(result.ok).toBe(false);
    expect(s.state.memory).toBe(10);
    expect(s.state.players[0]!.battleArea).toHaveLength(0);
    expect(s.state.players[0]!.trash.map(({ cardId }) => cardId)).toEqual(materials);
  },
);

it.each(["BT3-075", "BT2-079"])(
  "digivolves normally over %s and suspends another Blocker without a deletion target",
  async (base) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX9-051", as: "textOnly" },
            { card: "BT2-058", as: "blocker" },
            { card: base, as: "base" },
          ],
          hand: [{ card, as: "combined" }],
          deck: ["BT1-009"],
        },
      },
      accept,
    );
    s.state.memory = 5;
    await s.ready();
    const host = s.perm("base");
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        instanceId: s.inst("combined").instanceId,
        permanentId: host.permanentId,
      }),
    ).toEqual({ ok: true });
    await settle();
    expect(s.state.memory).toBe(1);
    expect(s.perm("textOnly").isSuspended).toBe(false);
    expect(s.perm("blocker").isSuspended).toBe(true);
    expect(observe(s.engine).isRestricted(host, "beAffected")).toBe(true);
    expect(host.currentDP).toBe(14000);
    await advance(s.engine).verb.suspend([host.permanentId]);
    expect(host.currentDP).toBe(17000);
  },
);

it.each([true, false])(
  "only an allied active Blocker triggers the optional unsuspend payment (accept=%s)",
  async (acceptCost) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card, as: "host", suspended: true },
            { card: "EX9-051", as: "textOnly" },
            { card: "BT2-058", as: "blocker" },
          ],
        },
        1: { battleArea: [{ card: "BT2-072", as: "enemy" }] },
      },
      { autoAcceptOptional: acceptCost, autoDeclineOptional: !acceptCost, autoSelectCards: true },
    );
    await s.ready();
    const { verb } = advance(s.engine);
    const host = s.perm("host");
    await verb.suspend([s.perm("enemy").permanentId, s.perm("textOnly").permanentId]);
    expect(host.isSuspended).toBe(true);
    expect(host.currentDP).toBe(14000);
    await verb.suspend([s.perm("blocker").permanentId]);
    await settle();
    expect(s.state.pendingDecision).toBeUndefined();
    expect(host.isSuspended).toBe(!acceptCost);
    expect(host.currentDP).toBe(acceptCost ? 17000 : 14000);
    expect(observe(s.engine).isRestricted(host, "beDeleted")).toBe(acceptCost);
  },
);
