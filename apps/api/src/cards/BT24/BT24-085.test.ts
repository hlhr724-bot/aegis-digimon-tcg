import { EffectTiming } from "@aegis/shared";
import { describe, expect, it } from "vitest";
import { advance } from "../../engine/testkit/advance.js";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import { observe } from "../../engine/testkit/observe.js";
import { compiled } from "./BT24-085.js";
import "../index.js";

describe("BT24-085 Dan Yuki & Kanan Yuki", () => {
  it("gates both optional trailing clauses behind the single suspend cost and opponent-memory cap", () => {
    expect(compiled).toMatchObject({ coverage: "full", residual: [] });
    expect(compiled.effects[0]).toMatchObject({
      trigger: "StartOfYourMainPhase",
      actions: [{ kind: "GainMemory", amount: 1, condition: { kind: "memoryAtMost", value: 4 } }],
    });
    expect(compiled.effects[1]).toMatchObject({
      trigger: "EndOfYourTurn",
      actions: [
        {
          kind: "CostGatedBlock",
          optional: true,
          abortOnDecline: true,
          cost: { kind: "suspend", target: { isSelf: true } },
          actions: [
            {
              kind: "UseOptionWithoutCost",
              from: ["hand"],
              payCost: false,
              optional: true,
              filter: { playCostLte: 0, playCostLteScaling: { unit: "memory", per: 1 } },
            },
          ],
        },
        { kind: "Attack", optional: true, target: { filter: { kind: ["Digimon"] }, count: 1 } },
      ],
    });
    expect(compiled.effects[2]).toMatchObject({
      trigger: "Security",
      isSecurity: true,
      actions: [{ kind: "PlayWithoutCost", payCost: false }],
    });
  });

  it.each([
    [4, 5],
    [5, 5],
  ])("changes memory from %i to %i at the start-phase boundary", async (memory, expected) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT24-085", as: "source" }],
          hand: [{ card: "BT1-009", as: "spare" }],
          deck: ["BT1-010", "BT1-011"],
        },
        1: { security: ["BT1-012"], deck: ["BT1-013", "BT1-014"] },
      },
      { autoDeclineOptional: true },
    );
    s.state.memory = memory;
    await s.ready();
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(s.state.memory).toBe(expected);
    advance(s.engine).endMainPhaseIfOpen(0);
    await turn;
  });

  it("suspends, uses a TS Option within the opponent-memory cap, then lets a TS Digimon attack", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT24-024", as: "attacker" },
          ],
          hand: [{ card: "BT24-092", as: "option" }],
        },
        1: {
          battleArea: [{ card: "BT3-089", as: "opponent" }],
          security: [{ card: "BT1-012", as: "security" }],
          deck: ["BT1-013", "BT1-014"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, preferInstanceIds: preferred },
    );
    preferred.push(s.inst("option").instanceId, s.perm("attacker").topCard.instanceId);
    s.state.memory = 3;
    await s.ready();

    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(s.state.memory).toBe(4);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(() => observe(s.engine).hasAttackedThisTurn(s.perm("attacker")));

    expect(s.perm("source").isSuspended).toBe(true);
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).not.toContain(s.inst("option").instanceId);
    expect(s.perm("attacker").linked.map((card) => card.instanceId)).toContain(s.inst("option").instanceId);
    expect(s.state.players[1]!.trash.map((card) => card.instanceId)).toContain(s.inst("opponent").instanceId);
    expect(s.state.players[1]!.trash.map((card) => card.instanceId)).toContain(s.inst("security").instanceId);
    expect(s.state.players[1]!.security).toHaveLength(0);
    expect(observe(s.engine).hasAttackedThisTurn(s.perm("attacker"))).toBe(true);
    expect(s.events.filter((event) => event.kind === "securityChecked")).toHaveLength(1);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(observe(s.engine).isAttacking()).toBe(false);
    await turn;
    expect(s.state.memory).toBe(-3);
  });

  it("cannot use an Option above the opponent-memory cap but may still attack", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT24-024", as: "attacker" },
          ],
          hand: [{ card: "BT24-092", as: "option" }],
        },
        1: { security: [] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = -2;
    await s.ready();

    await advance(s.engine).fire(EffectTiming.EndOfYourTurn, s.perm("source"));
    await settle(() => observe(s.engine).hasAttackedThisTurn(s.perm("attacker")));

    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("option").instanceId);
    expect(observe(s.engine).hasAttackedThisTurn(s.perm("attacker"))).toBe(true);
  });

  it("does not use Wide Plasment when its live security-scaled use cost exceeds opposing memory", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT24-085", as: "source" }],
          hand: [{ card: "BT26-033", as: "widePlasment" }],
          security: [{ card: "BT1-009", as: "security" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = -2;
    await s.ready();

    await advance(s.engine).fire(EffectTiming.EndOfYourTurn, s.perm("source"));
    await settle(() => s.state.pendingDecision === undefined);

    expect(s.perm("source").isSuspended).toBe(true);
    expect(s.state.players[0]!.hand.map(({ instanceId }) => instanceId)).toContain(s.inst("widePlasment").instanceId);
    expect(s.state.players[0]!.trash).toHaveLength(0);
    expect(s.state.players[0]!.security).toHaveLength(1);
  });

  it("uses the capped Option but declines the optional subsequent attack (Q5673)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT24-024", as: "attacker" },
          ],
          hand: [{ card: "BT24-092", as: "option" }],
          deck: ["BT1-009", "BT1-010", "BT1-011"],
        },
        1: { security: [{ card: "BT1-012", as: "security" }], deck: ["BT1-013", "BT1-014"] },
      },
      { autoSelectCards: true },
    );
    s.state.memory = 3;
    await s.ready();
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(() => s.decisions.some(({ req }) => req.kind === "optional"));
    const optionPrompt = s.decisions.find(({ req }) => req.kind === "optional")!.req;
    expect(optionPrompt.options?.effectTextPart).toBe(
      "[End of Your Turn] By suspending this Tamer, you may use 1 [TS] trait Option card with as high or lower a use cost as your opponent's memory from your hand without paying the cost. Then, 1 of your Digimon with the [TS] trait may attack.",
    );
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: optionPrompt.decisionId,
        response: { kind: "optional", accept: true },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.decisions.filter(({ req }) => req.kind === "optional").length >= 2);
    const linkPrompt = s.decisions.filter(({ req }) => req.kind === "optional")[1]!.req;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: linkPrompt.decisionId,
        response: { kind: "optional", accept: true },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.decisions.filter(({ req }) => req.kind === "optional").length >= 3);
    const attackPrompt = s.decisions.filter(({ req }) => req.kind === "optional")[2]!.req;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: attackPrompt.decisionId,
        response: { kind: "optional", accept: false },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision === undefined);
    expect(s.perm("source").isSuspended).toBe(true);
    expect(s.perm("attacker").linked.map((card) => card.instanceId)).toContain(s.inst("option").instanceId);
    expect(observe(s.engine).hasAttackedThisTurn(s.perm("attacker"))).toBe(false);
    expect(s.state.players[1]!.security.map((card) => card.instanceId)).toEqual([s.inst("security").instanceId]);
    expect(s.state.memory).toBe(-3);
    advance(s.engine).endMainPhaseIfOpen(0);
    await turn;
    expect(s.state.pendingDecision).toBeUndefined();
    expect(observe(s.engine).isAttacking()).toBe(false);
    expect(s.perm("attacker").isSuspended).toBe(false);
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).not.toContain(s.inst("option").instanceId);
    expect(s.state.players[1]!.security.map((card) => card.instanceId)).toEqual([s.inst("security").instanceId]);
    expect(s.events.filter((event) => event.kind === "securityChecked")).toHaveLength(0);
  });

  it("publicly links BT24-091 before its End-of-Turn attack (Q5686)", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT24-024", as: "attacker" },
          ],
          hand: [
            { card: "BT3-089", as: "memoryPlay" },
            { card: "BT24-091", as: "option" },
          ],
          deck: ["BT1-009", "BT1-010", "BT1-011"],
        },
        1: {
          battleArea: [
            { card: "BT1-009", as: "low" },
            { card: "BT1-014", as: "high" },
          ],
          security: [{ card: "BT1-012", as: "security" }],
          deck: ["BT1-013", "BT1-015"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true, preferInstanceIds: preferred },
    );
    preferred.push(s.inst("option").instanceId, s.perm("attacker").topCard.instanceId);
    s.state.memory = 3;
    await s.ready();
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(s.state.memory).toBe(4);
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("memoryPlay").instanceId })).toEqual({
      ok: true,
    });
    expect(s.state.memory).toBe(-6);
    await settle(() => s.events.filter((event) => event.kind === "securityChecked").length === 1);
    await settle(() => s.state.players[1]!.hand.some((card) => card.instanceId === s.inst("low").instanceId));
    expect(s.state.players[1]!.hand.map((card) => card.instanceId)).toEqual(
      expect.arrayContaining([s.inst("low").instanceId, s.inst("high").instanceId]),
    );
    expect(s.perm("attacker").linked.map((card) => card.instanceId)).toContain(s.inst("option").instanceId);
    expect(s.state.players[1]!.battleArea).toHaveLength(0);
    expect(s.state.players[1]!.security).toHaveLength(0);
    expect(s.state.memory).toBe(-6);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(observe(s.engine).isAttacking()).toBe(false);
    expect(s.perm("source").isSuspended).toBe(true);
    expect(s.state.players[1]!.trash.map((card) => card.instanceId)).toEqual(
      expect.arrayContaining([s.inst("security").instanceId]),
    );
    expect(s.events.filter((event) => event.kind === "securityChecked")).toHaveLength(1);
    await turn;
  });

  it("publicly uses BT24-097 after deleting the highest-level enemy (Q5708)", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT24-024", as: "attacker" },
          ],
          hand: [
            { card: "BT3-089", as: "memoryPlay" },
            { card: "BT24-097", as: "option" },
          ],
          deck: ["BT1-009", "BT1-010", "BT1-011"],
        },
        1: {
          battleArea: [
            { card: "BT1-080", as: "enemySix" },
            { card: "BT1-020", as: "enemyFive" },
          ],
          security: [{ card: "BT1-012", as: "security" }],
          deck: ["BT1-013", "BT1-015"],
        },
      },
      {
        autoAcceptOptional: true,
        autoSelectCards: true,
        autoChooseOption: true,
        preferInstanceIds: preferred,
      },
    );
    preferred.push(s.inst("option").instanceId, s.perm("attacker").topCard.instanceId);
    s.state.memory = 3;
    await s.ready();
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(s.state.memory).toBe(4);
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("memoryPlay").instanceId })).toEqual({
      ok: true,
    });
    expect(s.state.memory).toBe(-6);
    await settle(() => s.events.filter((event) => event.kind === "securityChecked").length === 1);
    await settle(() => s.state.players[1]!.trash.some((card) => card.instanceId === s.inst("enemyFive").instanceId));
    expect(s.state.players[1]!.trash.map((card) => card.instanceId)).toEqual(
      expect.arrayContaining([
        s.inst("enemySix").instanceId,
        s.inst("enemyFive").instanceId,
        s.inst("security").instanceId,
      ]),
    );
    expect(s.state.players[1]!.security).toHaveLength(0);
    expect(s.perm("attacker").linked.map((card) => card.instanceId)).toContain(s.inst("option").instanceId);
    expect(s.perm("source").isSuspended).toBe(true);
    expect(s.events.filter((event) => event.kind === "securityChecked")).toHaveLength(1);
    expect(s.state.memory).toBe(-6);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(observe(s.engine).isAttacking()).toBe(false);
    await turn;
  });

  it("publicly uses Sonic Shot before the trailing TS attack (Q5701)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT24-024", as: "attacker" },
          ],
          hand: [{ card: "BT24-095", as: "sonicShot" }],
          security: ["BT1-009", "BT1-009"],
        },
        1: {
          battleArea: [{ card: "BT1-020", as: "enemy", dp: 6000 }],
          security: [{ card: "BT1-012", as: "security" }],
          deck: ["BT1-013", "BT1-014"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 2;
    await s.ready();

    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(s.state.memory).toBe(3);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(
      () =>
        s.state.players[1]!.hand.some((card) => card.instanceId === s.inst("enemy").instanceId) &&
        s.events.filter((event) => event.kind === "securityChecked").length === 1 &&
        !observe(s.engine).isAttacking(),
    );

    expect(s.perm("source").isSuspended).toBe(true);
    expect(s.perm("attacker").isSuspended).toBe(true);
    expect(s.perm("attacker").linked.map((card) => card.instanceId)).toEqual([s.inst("sonicShot").instanceId]);
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).not.toContain(s.inst("sonicShot").instanceId);
    expect(s.state.players[1]!.hand.map((card) => card.instanceId)).toContain(s.inst("enemy").instanceId);
    expect(s.state.players[1]!.security).toHaveLength(0);
    expect(s.state.players[1]!.trash.map((card) => card.instanceId)).toContain(s.inst("security").instanceId);
    expect(s.state.memory).toBe(-3);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(observe(s.engine).isAttacking()).toBe(false);
    await turn;
  });

  it("publicly uses Ignition Flare before the trailing TS attack (Q6442)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT24-024", as: "attacker" },
          ],
          hand: [
            { card: "BT3-089", as: "memoryPlay" },
            { card: "BT25-093", as: "ignitionFlare" },
          ],
          security: ["BT1-009", "BT1-009"],
        },
        1: {
          battleArea: [
            { card: "BT1-009", as: "lowEnemy" },
            { card: "BT1-020", as: "highEnemy" },
          ],
          security: [{ card: "BT1-012", as: "security" }],
          deck: ["BT1-013", "BT1-014"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 3;
    await s.ready();

    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(s.state.memory).toBe(4);
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("memoryPlay").instanceId })).toEqual({
      ok: true,
    });
    expect(s.state.memory).toBe(-6);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(
      () =>
        s.state.players[1]!.trash.some((card) => card.instanceId === s.inst("highEnemy").instanceId) &&
        s.events.filter((event) => event.kind === "securityChecked").length === 1 &&
        !observe(s.engine).isAttacking(),
    );

    expect(s.perm("source").isSuspended).toBe(true);
    expect(s.perm("attacker").isSuspended).toBe(true);
    expect(s.perm("attacker").linked.map((card) => card.instanceId)).toEqual([s.inst("ignitionFlare").instanceId]);
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).not.toContain(s.inst("ignitionFlare").instanceId);
    expect(s.state.players[1]!.trash.map((card) => card.instanceId)).toEqual(
      expect.arrayContaining([
        s.inst("lowEnemy").instanceId,
        s.inst("highEnemy").instanceId,
        s.inst("security").instanceId,
      ]),
    );
    expect(s.state.players[1]!.security).toHaveLength(0);
    expect(s.state.memory).toBe(-6);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(observe(s.engine).isAttacking()).toBe(false);
    await turn;
  });

  it("continues 085's trailing attack after BT26-097 places it under Aegiomon (Q7171)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-034", as: "aegiomon" },
            { card: "BT24-085", as: "source" },
          ],
          hand: [{ card: "BT26-097", as: "thunder" }],
          security: [{ card: "BT1-009", as: "ownSecurity" }],
        },
        1: { security: [{ card: "BT1-012", as: "enemySecurity" }], deck: ["BT1-013", "BT1-014"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true },
    );
    const sourcePermanentId = s.perm("source").permanentId;
    const aegiomonId = s.perm("aegiomon").topCard.instanceId;
    s.state.memory = 6;
    await s.ready();

    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(s.state.memory).toBe(6);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(
      () =>
        s.events.filter((event) => event.kind === "securityChecked").length === 1 &&
        !observe(s.engine).isAttacking() &&
        s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT24-034"),
    );

    expect(s.state.players[0]!.battleArea.some((permanent) => permanent.permanentId === sourcePermanentId)).toBe(false);
    const aegiomon = s.perm("aegiomon");
    expect(aegiomon.topCard.instanceId).toBe(aegiomonId);
    expect(aegiomon.stack.map((card) => card.instanceId)).toEqual([s.inst("source").instanceId]);
    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).toContain(s.inst("thunder").instanceId);
    expect(s.state.players[0]!.security.map((card) => card.instanceId)).toEqual([s.inst("ownSecurity").instanceId]);
    expect(s.state.players[1]!.security).toHaveLength(0);
    expect(s.state.players[1]!.trash.map((card) => card.instanceId)).toContain(s.inst("enemySecurity").instanceId);
    expect(s.events.filter((event) => event.kind === "securityChecked")).toHaveLength(1);
    expect(s.state.memory).toBe(-3);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(observe(s.engine).isAttacking()).toBe(false);
    await turn;
  });

  it("plays BT24-085 from Security through a public opponent attack", async () => {
    const s = setupEngine(
      {
        0: {
          security: [
            { card: "BT24-085", as: "source" },
            { card: "BT1-009", as: "remainingSecurity" },
          ],
          deck: ["BT1-010", "BT1-011"],
        },
        1: {
          battleArea: [{ card: "BT1-020", as: "attacker" }],
          hand: [{ card: "BT1-009", as: "spare" }],
          deck: ["BT1-011", "BT1-012"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.turnSeat = 1;
    s.state.memory = 3;
    await s.ready();

    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(1);
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(
      () =>
        s.state.players[0]!.battleArea.some(
          (permanent) => permanent.topCard.instanceId === s.inst("source").instanceId,
        ) &&
        s.events.filter((event) => event.kind === "securityChecked").length === 1 &&
        !observe(s.engine).isAttacking(),
    );

    expect(s.state.players[0]!.security.map((card) => card.instanceId)).toEqual([
      s.inst("remainingSecurity").instanceId,
    ]);
    expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard.instanceId)).toEqual([
      s.inst("source").instanceId,
    ]);
    await advance(s.engine).waitForMainPhase(1);
    expect(s.state.memory).toBe(3);
    expect(s.events.filter((event) => event.kind === "securityChecked")).toHaveLength(1);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(observe(s.engine).isAttacking()).toBe(false);
    advance(s.engine).endMainPhaseIfOpen(1);
    await turn;
  });

  it("keeps an above-cap BT24-097 in hand while still allowing the TS attack", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT24-024", as: "attacker" },
          ],
          hand: [{ card: "BT24-097", as: "option" }],
          security: [{ card: "BT1-009", as: "security" }],
        },
        1: { security: [{ card: "BT1-012", as: "enemySecurity" }], deck: ["BT1-013", "BT1-014"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 6;
    await s.ready();

    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(s.state.memory).toBe(6);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(
      () =>
        observe(s.engine).hasAttackedThisTurn(s.perm("attacker")) &&
        s.events.filter((event) => event.kind === "securityChecked").length === 1 &&
        !observe(s.engine).isAttacking(),
    );

    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("option").instanceId);
    expect(s.perm("source").isSuspended).toBe(true);
    expect(observe(s.engine).hasAttackedThisTurn(s.perm("attacker"))).toBe(true);
    expect(s.state.players[1]!.security).toHaveLength(0);
    expect(s.state.players[1]!.trash.map((card) => card.instanceId)).toContain(s.inst("enemySecurity").instanceId);
    expect(s.state.memory).toBe(-3);
    expect(s.state.pendingDecision).toBeUndefined();
    await turn;
  });

  it("does not offer a non-TS Option or attack with a non-TS Digimon", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT3-089", as: "boltmon" },
          ],
          hand: [{ card: "BT1-091", as: "option" }],
          security: [{ card: "BT1-009", as: "security" }],
        },
        1: { security: [{ card: "BT1-012", as: "enemySecurity" }], deck: ["BT1-013", "BT1-014"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 2;
    await s.ready();

    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(s.state.memory).toBe(3);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(() => s.state.pendingDecision === undefined && !observe(s.engine).isAttacking());

    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toEqual([s.inst("option").instanceId]);
    expect(s.perm("source").isSuspended).toBe(true);
    expect(s.perm("boltmon").isSuspended).toBe(false);
    expect(s.state.players[1]!.security.map((card) => card.instanceId)).toEqual([s.inst("enemySecurity").instanceId]);
    expect(s.events.filter((event) => event.kind === "securityChecked")).toHaveLength(0);
    expect(s.state.memory).toBe(-3);
    expect(s.state.pendingDecision).toBeUndefined();
    await turn;
  });

  it("allows declining the payable suspension and skips both dependent clauses", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT24-024", as: "attacker" },
          ],
          hand: [{ card: "BT24-092", as: "option" }],
          security: [{ card: "BT1-009", as: "security" }],
        },
        1: { security: [{ card: "BT1-012", as: "enemySecurity" }], deck: ["BT1-013", "BT1-014"] },
      },
      { autoSelectCards: true },
    );
    s.state.memory = 2;
    await s.ready();
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(() => s.state.pendingDecision?.kind === "optional");
    const decision = s.state.pendingDecision!;
    expect(decision.kind).toBe("optional");
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: decision.decisionId,
        response: { kind: "optional", accept: false },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision === undefined);

    expect(s.perm("source").isSuspended).toBe(false);
    expect(s.perm("attacker").isSuspended).toBe(false);
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("option").instanceId);
    expect(s.state.players[1]!.security.map((card) => card.instanceId)).toEqual([s.inst("enemySecurity").instanceId]);
    expect(s.events.filter((event) => event.kind === "securityChecked")).toHaveLength(0);
    expect(s.state.memory).toBe(-3);
    expect(s.state.pendingDecision).toBeUndefined();
    advance(s.engine).endMainPhaseIfOpen(0);
    await turn;
  });

  it("allows using no Option after paying suspension, then accepts the trailing TS attack", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT24-024", as: "attacker" },
          ],
          hand: [{ card: "BT24-092", as: "option" }],
          security: [{ card: "BT1-009", as: "security" }],
        },
        1: { security: [{ card: "BT1-012", as: "enemySecurity" }], deck: ["BT1-013", "BT1-014"] },
      },
      { autoSelectCards: true, declinePrompts: ["Dan Yuki & Kanan Yuki"] },
    );
    s.state.memory = 2;
    await s.ready();
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(() => s.state.pendingDecision?.kind === "optional");
    const suspendDecision = s.state.pendingDecision!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: suspendDecision.decisionId,
        response: { kind: "optional", accept: true },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "optional");
    const attackDecision = s.state.pendingDecision!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: attackDecision.decisionId,
        response: { kind: "optional", accept: true },
      }),
    ).toEqual({ ok: true });
    await settle(
      () =>
        s.events.filter((event) => event.kind === "securityChecked").length === 1 && !observe(s.engine).isAttacking(),
    );

    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("option").instanceId);
    expect(s.perm("source").isSuspended).toBe(true);
    expect(s.perm("attacker").isSuspended).toBe(true);
    expect(s.perm("attacker").linked).toHaveLength(0);
    expect(s.state.players[1]!.security).toHaveLength(0);
    expect(s.state.players[1]!.trash.map((card) => card.instanceId)).toContain(s.inst("enemySecurity").instanceId);
    expect(s.state.memory).toBe(-3);
    expect(s.state.pendingDecision).toBeUndefined();
    advance(s.engine).endMainPhaseIfOpen(0);
    await turn;
  });

  it("skips both End-of-Turn tails when Security has already suspended this Tamer (Q5672)", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT24-024", as: "attackerA" },
            { card: "BT24-011", as: "readyB" },
          ],
          hand: [{ card: "BT24-092", as: "option" }],
          deck: ["BT1-009", "BT1-010", "BT1-011"],
        },
        1: {
          security: [
            { card: "BT8-102", as: "samadhi" },
            { card: "BT1-009", as: "remainingOne" },
            { card: "BT1-010", as: "remainingTwo" },
          ],
          deck: ["BT1-011", "BT1-012"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, preferInstanceIds: preferred },
    );
    preferred.push(s.perm("source").permanentId);
    s.state.memory = 3;
    await s.ready();
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attackerA").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.events.filter((event) => event.kind === "securityChecked").length === 1);
    await settle(() => s.perm("source").isSuspended);
    expect(s.perm("source").isSuspended).toBe(true);
    expect(s.state.players[1]!.security.map((card) => card.instanceId)).toEqual([
      s.inst("remainingOne").instanceId,
      s.inst("remainingTwo").instanceId,
    ]);
    expect(s.events.filter((event) => event.kind === "securityChecked")).toHaveLength(1);
    advance(s.engine).endMainPhaseIfOpen(0);
    await turn;
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("option").instanceId);
    expect(s.perm("readyB").isSuspended).toBe(false);
    expect(observe(s.engine).hasAttackedThisTurn(s.perm("readyB"))).toBe(false);
    expect(s.state.memory).toBe(-3);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(observe(s.engine).isAttacking()).toBe(false);
    expect(s.events.filter((event) => event.kind === "securityChecked")).toHaveLength(1);
    expect(s.state.players[1]!.security.map((card) => card.instanceId)).toEqual([
      s.inst("remainingOne").instanceId,
      s.inst("remainingTwo").instanceId,
    ]);
  });

  it("processes neither trailing clause when the Tamer cannot pay the suspension cost (Q5672)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source", suspended: true },
            { card: "BT24-013", as: "attacker" },
          ],
          hand: [{ card: "BT24-092", as: "option" }],
        },
        1: { security: [] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = -3;
    await s.ready();

    await advance(s.engine).fire(EffectTiming.EndOfYourTurn, s.perm("source"));

    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("option").instanceId);
    expect(observe(s.engine).hasAttackedThisTurn(s.perm("attacker"))).toBe(false);
  });

  it("runs the End of Your Turn effect through the natural turn window", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT24-024", as: "attacker" },
          ],
        },
        1: { security: ["BT1-013"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();
    const source = s.perm("source");
    const attacker = s.perm("attacker");
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(() => observe(s.engine).hasAttackedThisTurn(attacker));
    expect(source.isSuspended).toBe(true);
    expect(observe(s.engine).hasAttackedThisTurn(attacker)).toBe(true);
    await turn;
  });

  it("plays itself from security without paying the cost", async () => {
    const s = setupEngine({ 0: { security: [{ card: "BT24-085", as: "source" }] } });
    await s.ready();

    await advance(s.engine).fireForInstance(EffectTiming.Security, s.inst("source"));
    await settle(() =>
      s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.instanceId === s.inst("source").instanceId),
    );
    expect(s.state.players[0]!.security).toHaveLength(0);
  });

  it("repeats the public End of Your Turn attack after the opponent's turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT24-024", as: "attacker" },
          ],
          deck: ["BT1-009", "BT1-009", "BT1-009", "BT1-009"],
        },
        1: { security: ["BT1-012", "BT1-012", "BT1-012"], deck: ["BT1-009", "BT1-009", "BT1-009"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.turnSeat = 0;
    await s.ready();

    const firstTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(() => observe(s.engine).hasAttackedThisTurn(s.perm("attacker")));
    expect(s.perm("source").isSuspended).toBe(true);
    await firstTurn;

    s.state.turnSeat = 1;
    s.state.memory = 3;
    await advance(s.engine).runTurn(1);
    s.state.turnSeat = 0;
    s.state.memory = 3;
    const secondTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(() => observe(s.engine).hasAttackedThisTurn(s.perm("attacker")));
    expect(s.perm("source").isSuspended).toBe(true);
    await secondTurn;
  });
});

describe("BT24-085 Dan Yuki & Kanan Yuki — KB Q&A rulings", () => {
  it.each([
    [4, 5],
    [0, 1],
    [-3, -2],
    [5, 5],
  ])(
    "reads 4 or less memory as the gauge at 4 or further right on your side, so %i memory becomes %i (Q5671)",
    async (memory, expected) => {
      const s = setupEngine({ 0: { battleArea: [{ card: "BT24-085", as: "source" }] } });
      s.state.memory = memory;
      await s.ready();

      await advance(s.engine).fire(EffectTiming.OnStartMainPhase, s.perm("source"));

      expect(s.state.memory).toBe(expected);
    },
  );

  it("lets the Digimon that linked Shock Plasma during the End-of-Turn use activate its link effect on the trailing attack (Q5691)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT24-085", as: "source" },
            { card: "BT24-024", as: "attacker" },
          ],
          hand: [{ card: "BT24-092", as: "shockPlasma" }],
          security: ["BT1-009", "BT1-009"],
        },
        1: {
          battleArea: [
            { card: "BT1-020", as: "mainTarget", dp: 6000 },
            { card: "BT1-020", as: "linkTarget", dp: 6000 },
          ],
          security: [{ card: "BT1-012", as: "security" }],
          deck: ["BT1-013", "BT1-014"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 2;
    await s.ready();

    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(
      () =>
        s.events.filter((event) => event.kind === "securityChecked").length === 1 &&
        !observe(s.engine).isAttacking() &&
        s.state.pendingDecision === undefined,
    );

    expect(s.perm("source").isSuspended).toBe(true);
    expect(s.perm("attacker").linked.map((card) => card.instanceId)).toEqual([s.inst("shockPlasma").instanceId]);
    expect(observe(s.engine).hasAttackedThisTurn(s.perm("attacker"))).toBe(true);
    expect(s.state.players[1]!.battleArea).toHaveLength(0);
    expect(s.state.players[1]!.trash.map((card) => card.instanceId)).toEqual(
      expect.arrayContaining([s.inst("mainTarget").instanceId, s.inst("linkTarget").instanceId]),
    );
    await turn;
  });
});
