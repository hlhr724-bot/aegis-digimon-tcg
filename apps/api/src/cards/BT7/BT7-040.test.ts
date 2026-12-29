import { describe, it, expect } from "vitest";
import type { Intent } from "@aegis/shared/protocol/intents";
import { EffectTiming, Zone } from "@aegis/shared/schema/enums";
import { requireCardDefinition } from "@aegis/shared/cards/registry";
import { setupScenario } from "#api/engine/testkit/scenario";
import fixture from "#api/engine/scenarios/variable-digi-burst.fixture";
import { setupEngine, settle, type EngineSetup } from "#api/engine/testkit/harness";
import "#api/cards/BT7/BT7-040";
import "#api/cards/BT7/BT7-031";
import "#api/cards/BT8/BT8-081";
import "#api/cards/LM/LM-059";
import { advance } from "#api/engine/testkit/advance";
import { effectsOf } from "#api/engine/effects/collect";
import { observe } from "#api/engine/testkit/observe";

function digiBurstIntent(s: EngineSetup): Intent {
  const host = s.perm("rasenmon");
  const effect = observe(s.engine)
    .activatableEffects(host)
    .find((entry) => entry.effectKey.startsWith("BT7-040/"))!;
  return { type: "activateEffect", sourceInstanceId: host.topCard.instanceId, effectKey: effect.effectKey };
}

describe("BT7-040 Rasenmon — Main Digi-Burst", () => {
  it.each([3, 4, 5])("lets the player pay two chosen sources out of %i and keeps the others", async (size) => {
    const s = setupEngine({
      0: {
        battleArea: [
          {
            card: "BT7-040",
            as: "rasenmon",
            under: ["BT1-005", "BT7-031", "BT7-034", "BT7-039", "BT7-031"].slice(0, size),
          },
        ],
      },
      1: { battleArea: [{ card: "BT7-040", as: "target", dp: 15000 }] },
    });
    await s.ready();
    const host = s.perm("rasenmon");
    const sources = host.stack.map((card) => card.instanceId);
    const intent = digiBurstIntent(s);
    const memory = s.state.memory;
    expect(s.engine.applyIntent(0, intent)).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision !== undefined || host.stack.length !== size);
    const request = s.decisions.at(-1)?.req;
    expect(request).toMatchObject({
      kind: "selectCards",
      seat: 0,
      options: { candidateInstanceIds: sources, min: 1, max: Math.min(4, size) },
    });
    expect(host.stack).toHaveLength(size);
    const selected = [sources[0]!, sources[2]!];
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: request!.decisionId,
        response: { kind: "selectCards", instanceIds: selected },
      }),
    ).toEqual({ ok: true });
    await settle(
      () => !s.state.pendingDecision && s.engine.mainVerbContinuationsInFlight === 0 && host.stack.length === size - 2,
    );
    expect(host.stack.map((card) => card.instanceId)).toEqual(sources.filter((id) => !selected.includes(id)));
    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).toEqual(expect.arrayContaining(selected));
    expect(s.perm("target").currentDP).toBe(9000);
    expect(s.state.memory).toBe(memory);
    expect(s.engine.applyIntent(0, intent)).toMatchObject({ ok: false });
  });

  it("can pay Digi-Burst and trigger Fury Mode even without an opposing target", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "BT7-040", as: "rasenmon", under: ["BT8-081", "BT7-034"], suspended: true }] },
      },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    await s.ready();
    const host = s.perm("rasenmon");
    expect(s.engine.applyIntent(0, digiBurstIntent(s))).toEqual({ ok: true });
    await settle(() => !s.state.pendingDecision && s.engine.mainVerbContinuationsInFlight === 0);
    expect(host.stack).toHaveLength(0);
    expect(host.isSuspended).toBe(false);
    expect(host.currentDP).toBe(14000);
  });

  it("resolves the chosen sources' inherited effects and expires the DP loss after the turn", async () => {
    const s = setupScenario(fixture);
    await s.ready();
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    const host = s.perm("rasenmon");
    try {
      expect(
        s.engine.applyIntent(0, {
          type: "digivolve",
          permanentId: host.permanentId,
          instanceId: s.inst("evolving").instanceId,
        }),
      ).toEqual({ ok: true });
      await settle(() => host.stack.length === 4 && s.engine.mainVerbContinuationsInFlight === 0);
      expect(s.state.memory).toBe(3);
      expect(s.engine.applyIntent(0, digiBurstIntent(s))).toEqual({ ok: true });
      await settle(() => s.state.pendingDecision !== undefined);
      const request = s.decisions.at(-1)!.req;
      expect(request.options).toMatchObject({ min: 1, max: 4 });
      expect(
        s.engine.applyIntent(0, {
          type: "respondDecision",
          decisionId: request.decisionId,
          response: { kind: "selectCards", instanceIds: [s.inst("herissmon").instanceId, s.inst("filmon").instanceId] },
        }),
      ).toEqual({ ok: true });
      await settle(() => !s.state.pendingDecision && s.engine.mainVerbContinuationsInFlight === 0);
      expect(host.stack.map((card) => card.cardId)).toEqual(["BT7-003", "BT7-039"]);
      expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("herissmon").instanceId);
      expect(s.state.players[0]!.trash.map((card) => card.instanceId)).toEqual([s.inst("filmon").instanceId]);
      expect(s.perm("target").currentDP).toBe(5000);
    } finally {
      advance(s.engine).endMainPhaseIfOpen(0);
      await turn;
    }
    expect(s.perm("target").currentDP).toBe(11000);
  });

  it("does not offer Digi-Burst without digivolution cards", async () => {
    const s = setupEngine({
      0: { battleArea: [{ card: "BT7-040", as: "rasenmon" }] },
      1: { battleArea: [{ card: "BT7-040", as: "target" }] },
    });
    await s.ready();
    expect(observe(s.engine).activatableEffects(s.perm("rasenmon"))).toHaveLength(0);
  });

  it("trashes up to 4 digivolution cards and gives one opposing Digimon -3000 DP per card", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT7-040", under: ["BT1-005", "BT7-031", "BT7-034", "BT7-039"], as: "rasenmon" }],
        },
        1: {
          battleArea: [
            { card: "BT7-040", dp: 15000, as: "target" },
            { card: "BT7-039", dp: 15000, as: "otherTarget" },
          ],
        },
      },
      { autoSelectCards: true },
    );
    const source = observe(s.engine).cardSource(s.perm("rasenmon"));
    const effectKey = effectsOf(EffectTiming.OnDeclaration, source).find((effect) =>
      effect.effectKey.startsWith("BT7-040/"),
    )!.effectKey;

    expect(
      s.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: s.perm("rasenmon").topCard!.instanceId,
        effectKey,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("rasenmon").stack.length === 0 && s.perm("target").currentDP === 3000);

    expect(s.perm("target").currentDP).toBe(3000);
    expect(s.perm("otherTarget").currentDP).toBe(15000);
  });

  it("activates Digi-Burst up to 4 with only 3 stack cards and scales by the paid count (Q1569)", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "BT7-040", under: ["BT7-031", "BT7-034", "BT7-039"], as: "rasenmon" }] },
        1: { battleArea: [{ card: "BT7-040", dp: 15000, as: "target" }] },
      },
      { autoSelectCards: true },
    );
    const source = observe(s.engine).cardSource(s.perm("rasenmon"));
    const effectKey = effectsOf(EffectTiming.OnDeclaration, source).find((effect) =>
      effect.effectKey.startsWith("BT7-040/"),
    )!.effectKey;

    expect(
      s.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: s.perm("rasenmon").topCard!.instanceId,
        effectKey,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("rasenmon").stack.length === 0 && s.perm("target").currentDP === 6000);

    expect(s.perm("target").currentDP).toBe(6000);
  });
});

async function paidToEvolveIntoBT7040(opts: { security: number; extraReduction?: number }) {
  const s = setupEngine({
    0: {
      battleArea: [{ card: "BT1-057", dp: 5000, as: "base" }],
      hand: [{ card: "BT7-040", as: "evolving" }],
      security: Array.from({ length: opts.security }, () => "AD1-001"),
    },
  });
  const p0 = s.state.players[0]!;
  const base = s.perm("base");
  const evolving = s.inst("evolving");
  s.state.memory = 10;

  if (opts.extraReduction !== undefined) {
    advance(s.engine).ledgers.modifiers.addEvoCostAdjustment(
      ({ target }) => target.permanentId === base.permanentId,
      -opts.extraReduction,
      false,
      { continuous: false },
    );
  }

  await s.engine.recomputeContinuousEffects();
  const before = s.state.memory;
  s.engine.applyIntent(0, {
    type: "digivolve",
    permanentId: base.permanentId,
    instanceId: evolving.instanceId,
  });
  await settle(() => p0.battleArea.some((p) => p.topCard?.cardId === "BT7-040"));
  const evolved = p0.battleArea.some((p) => p.topCard?.cardId === "BT7-040");
  return { paid: before - s.state.memory, evolved };
}

describe("A3 BT7-040 — hand-resident SET digivolve cost = security count (Q1568)", () => {
  it.each([0, 4])(
    "Discord 1556821976922849360 sweep: Heat Training discounts the variable cost with %s security (Q1568)",
    async (security) => {
      const s = setupEngine(
        {
          0: {
            battleArea: [
              { card: "BT1-057", as: "base" },
              { card: "LM-059", as: "training" },
            ],
            hand: [{ card: "BT7-040", as: "evolving" }],
            security: Array.from({ length: security }, () => "BT1-009"),
          },
        },
        { autoAcceptOptional: true, autoSelectCards: true },
      );
      s.state.memory = 10;
      await s.ready();
      const effect = observe(s.engine)
        .activatableEffects(s.perm("training"))
        .find((entry) => entry.effectKey.startsWith("LM-059/"))!;
      expect(effect).toBeDefined();
      expect(
        s.engine.applyIntent(0, {
          type: "activateEffect",
          sourceInstanceId: s.inst("training").instanceId,
          effectKey: effect.effectKey,
        }),
      ).toEqual({ ok: true });
      await settle(() => s.perm("base").topCard.instanceId === s.inst("evolving").instanceId);
      expect(s.state.memory).toBe(10 - Math.max(0, Math.max(1, security) - 2));
      expect(s.state.players[0]!.trash.map((card) => card.cardId)).toContain("LM-059");
    },
  );

  it("with 4 security, digivolving into BT7-040 pays cost 4 (not the printed evoCost 5)", async () => {
    const { paid, evolved } = await paidToEvolveIntoBT7040({ security: 4 });
    expect(evolved).toBe(true);
    expect(paid).toBe(4);
  });

  it("with 0 security, the cost is floored at 1 (documented behavior `if count <= 0, count = 1`)", async () => {
    const { paid, evolved } = await paidToEvolveIntoBT7040({ security: 0 });
    expect(evolved).toBe(true);
    expect(paid).toBe(1);
  });

  it("Q1568 layering: with 4 security AND a -2 reduction, pays 4 - 2 = 2 (SET first, then delta)", async () => {
    const { paid, evolved } = await paidToEvolveIntoBT7040({ security: 4, extraReduction: 2 });
    expect(evolved).toBe(true);
    expect(paid).toBe(2);
  });
});

function evoCostForSeat1Base(opts: { seat0Security: number }): EngineSetup {
  const s = setupEngine({
    0: {
      hand: ["BT7-040"],
      security: Array.from({ length: opts.seat0Security }, () => "AD1-001"),
    },
    1: { battleArea: [{ card: "BT1-057", dp: 5000, as: "base1" }] },
  });
  s.state.turnSeat = 1;
  return s;
}

describe("A3 BT7-040 (CR-01) — hand-resident SET cost is owner-scoped (no cross-player corruption)", () => {
  it("player 0's hand static does NOT match player 1's digivolve into BT7-040 (no leak)", async () => {
    const s = evoCostForSeat1Base({ seat0Security: 7 });
    await s.engine.recomputeContinuousEffects();
    const into = requireCardDefinition("BT7-040");
    expect(advance(s.engine).ledgers.modifiers.evoCostFor(s.perm("base1"), into)).toBeUndefined();
  });

  it("player 1's OWN BT7-040 still applies to player 1 (owner-scope does not over-block)", async () => {
    const s = evoCostForSeat1Base({ seat0Security: 7 });
    s.give(1, Zone.Hand, "BT7-040");
    for (let i = 0; i < 4; i++) s.give(1, Zone.Security, "AD1-001");
    await s.engine.recomputeContinuousEffects();
    const into = requireCardDefinition("BT7-040");
    expect(advance(s.engine).ledgers.modifiers.evoCostFor(s.perm("base1"), into)).toEqual({ fixed: 4 });
  });
});

describe("BT7-040 Rasenmon — KB Q&A rulings", () => {
  it("gives only 1 opposing Digimon the scaled -DP when 2 digivolution cards are trashed (Q1570)", async () => {
    const preferredTargets: string[] = [];
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "BT7-040", under: ["BT7-031", "BT7-034"], as: "rasenmon" }] },
        1: {
          battleArea: [
            { card: "BT7-040", dp: 15000, as: "firstTarget" },
            { card: "BT7-039", dp: 15000, as: "secondTarget" },
          ],
        },
      },
      { autoSelectCards: true, preferInstanceIds: preferredTargets },
    );
    preferredTargets.push(s.perm("firstTarget").topCard!.instanceId);
    const source = observe(s.engine).cardSource(s.perm("rasenmon"));
    const effectKey = effectsOf(EffectTiming.OnDeclaration, source).find((effect) =>
      effect.effectKey.startsWith("BT7-040/"),
    )!.effectKey;

    expect(
      s.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: s.perm("rasenmon").topCard!.instanceId,
        effectKey,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("rasenmon").stack.length === 0 && s.perm("firstTarget").currentDP === 9000);

    const targetPrompt = s.decisions.find((decision) => decision.req.kind === "chooseTargets");
    expect(targetPrompt?.req.options?.max).toBe(1);
    expect(s.perm("firstTarget").currentDP).toBe(9000);
    expect(s.perm("secondTarget").currentDP).toBe(15000);
  });
});
