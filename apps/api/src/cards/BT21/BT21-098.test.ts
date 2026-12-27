import { observe } from "../../engine/testkit/observe.js";
import { EffectTiming } from "@aegis/shared";
import { describe, expect, it } from "vitest";
import { advance } from "../../engine/testkit/advance.js";
import { setupEngine as setup, settle } from "../../engine/testkit/harness.js";
import { compiled } from "./BT21-098.js";
import "../index.js";

describe("BT21-098 Ragnarok Cannon", () => {
  it("deletes exactly one lowest-play-cost opposing Digimon and places itself in the battle area", async () => {
    const s = setup(
      {
        0: { battleArea: [{ card: "BT21-062", as: "galacticmon" }], hand: [{ card: "BT21-098", as: "option" }] },
        1: {
          battleArea: [
            { card: "BT1-009", as: "low" },
            { card: "BT1-010", as: "high" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 10;
    const lowId = s.perm("low").permanentId;
    const highId = s.perm("high").permanentId;

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("option").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[1]!.battleArea.every((permanent) => permanent.permanentId !== lowId));

    expect(s.state.players[1]!.battleArea.some((permanent) => permanent.permanentId === highId)).toBe(true);
    expect(s.events.some((event) => event.kind === "cardPlayed" && event.cardId === "BT21-098")).toBe(true);
    expect(s.state.players[0]!.hand.some((card) => card.cardId === "BT21-098")).toBe(false);
    expect(s.state.memory).toBe(4);
    expect(s.events.some((event) => event.kind === "actionRejected")).toBe(false);
  });

  it("keeps Main deletion, Galacticmon Delay payload, and Security Vemmon play separate", () => {
    const main = compiled.effects.find((entry) => entry.trigger === "Main");
    expect(main?.actions[0]).toMatchObject({
      kind: "Delete",
      target: { filter: { controller: "opponent", superlative: "lowestPlayCost" } },
    });
    expect(main?.actions[1]).toEqual({ kind: "PlaceInBattleAreaSelf" });

    const yourTurn = compiled.effects.find((entry) => entry.trigger === "YourTurn");
    expect(yourTurn?.keywords).toEqual([{ keyword: "Delay", raw: "＜Delay＞" }]);
    expect(yourTurn?.actions[0]).toMatchObject({
      kind: "SubTrigger",
      event: "whenAttacking",
      sourceFilter: { controller: "mine", nameOrTrait: [{ tokens: ["Galacticmon"], match: "name" }] },
    });
    const subTrigger = yourTurn?.actions[0];
    expect(subTrigger?.kind).toBe("SubTrigger");
    if (subTrigger?.kind !== "SubTrigger") throw new Error("expected attack subtrigger");
    const nested = subTrigger.actions;
    expect(nested).toHaveLength(2);
    expect(nested[0]).toMatchObject({
      kind: "Delete",
      target: { filter: { superlative: "lowestPlayCost" } },
    });
    expect(nested[1]).toMatchObject({
      kind: "SecurityManipulation",
      op: "trashTop",
      leaveCount: 1,
      condition: { kind: "ifThisEffectDidNotDelete" },
    });

    const security = compiled.effects.find((entry) => entry.trigger === "Security");
    expect(security).toMatchObject({ isSecurity: true });
    expect(security?.actions[0]).toMatchObject({
      kind: "PlayWithoutCost",
      optional: true,
      from: ["hand", "trash"],
      target: { filter: { playCostLte: 6 } },
    });
    expect(security?.actions[1]).toEqual({ kind: "AddToHandSelf" });
  });

  it("Q4623 naturally deletes the lowest-cost Digimon when Galacticmon attacks", async () => {
    const s = setup(
      {
        0: {
          battleArea: [
            { card: "BT21-062", as: "galacticmon" },
            { card: "BT21-098", as: "option" },
          ],
        },
        1: {
          battleArea: [
            { card: "BT1-009", as: "low" },
            { card: "BT1-010", as: "high" },
          ],
          security: ["BT1-001", "BT1-002"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    const lowId = s.perm("low").permanentId;
    const highId = s.perm("high").permanentId;
    const optionId = s.perm("option").topCard.instanceId;
    await s.ready();
    s.perm("option").enterFieldTurnCount = s.state.turnCount - 1;
    s.perm("option").placedByEffect = true;
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("galacticmon").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => !s.state.players[1]!.battleArea.some((p) => p.permanentId === lowId));
    expect(s.state.players[1]!.battleArea.some((p) => p.permanentId === highId)).toBe(true);
    expect(s.state.players[0]!.trash.some((card) => card.instanceId === optionId)).toBe(true);
  });

  it("publicly ages a placed Option before Galacticmon activates its Delay", async () => {
    const s = setup(
      {
        0: {
          battleArea: [{ card: "BT11-111", as: "galacticmon" }],
          hand: [{ card: "BT21-098", as: "option" }],
          deck: ["BT1-011", "BT1-012", "BT1-013", "BT1-014"],
        },
        1: {
          battleArea: [
            { card: "BT1-009", as: "mainVictim" },
            { card: "BT1-010", as: "low" },
            { card: "BT1-018", as: "high" },
          ],
          security: ["BT1-001", "BT1-002", "BT1-003", "BT1-004"],
          deck: ["BT1-013", "BT1-014"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 10;
    await s.ready();
    const optionId = s.inst("option").instanceId;

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: optionId })).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.battleArea.some((p) => p.topCard.instanceId === optionId));
    expect(s.state.memory).toBe(4);

    await advance(s.engine).runTurn(0);
    s.state.turnSeat = 1;
    s.state.memory = 0;
    await advance(s.engine).runTurn(1);
    s.state.turnSeat = 0;
    s.state.memory = 10;
    const ownTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);

    const lowId = s.perm("low").permanentId;
    const highId = s.perm("high").permanentId;
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("galacticmon").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(
      () => !observe(s.engine).isAttacking() && !s.state.players[1]!.battleArea.some((p) => p.permanentId === lowId),
    );

    expect(s.state.players[1]!.battleArea.some((p) => p.permanentId === lowId)).toBe(false);
    expect(s.state.players[1]!.battleArea.some((p) => p.permanentId === highId)).toBe(true);
    expect(s.state.players[1]!.security).toHaveLength(1);
    expect(s.state.players[0]!.trash.some((card) => card.instanceId === optionId)).toBe(true);
    expect(observe(s.engine).isAttacking()).toBe(false);
    advance(s.engine).endMainPhaseIfOpen(0);
    await ownTurn;
  });

  it("Q4624 trashes security to one when the Delay deletion is prevented", async () => {
    const s = setup(
      {
        0: {
          battleArea: [
            { card: "BT21-062", as: "galacticmon" },
            { card: "BT21-098", as: "option" },
          ],
        },
        1: {
          battleArea: [{ card: "AD1-007", as: "protected", under: ["BT21-001", "BT21-010", "BT21-069", "BT21-022"] }],
          security: ["BT1-001", "BT1-002", "BT1-003"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    const protectedId = s.perm("protected").permanentId;
    const optionId = s.perm("option").topCard.instanceId;
    s.perm("option").enterFieldTurnCount = s.state.turnCount - 1;
    s.perm("option").placedByEffect = true;
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("galacticmon").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[1]!.security.length === 1);
    expect(s.state.players[1]!.battleArea.some((p) => p.permanentId === protectedId)).toBe(true);
    expect(s.state.players[1]!.security).toHaveLength(1);
    expect(s.state.players[0]!.trash.some((card) => card.instanceId === optionId)).toBe(true);

    const firstSecurityCheck = s.events.findIndex((event) => event.kind === "securityChecked");
    const firstSecurityTrash = s.events.findIndex(
      (event) => event.kind === "cardsMoved" && event.from === "security" && event.to === "trash",
    );
    expect(firstSecurityTrash).toBeGreaterThanOrEqual(0);
    expect(firstSecurityCheck === -1 || firstSecurityTrash < firstSecurityCheck).toBe(true);
  });

  it("never offers an Option card to the Security play", async () => {
    const s = setup(
      {
        0: {
          security: [{ card: "BT21-098", as: "option" }],
          trash: [{ card: "BT11-105", as: "vemmonOption" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 0;
    await s.ready();

    await advance(s.engine).fireForInstance(EffectTiming.SecuritySkill, s.inst("option"));
    await settle(() => s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("option").instanceId));

    const offered = s.decisions.flatMap(({ req }) => req.options?.candidateInstanceIds ?? []);
    expect(offered).not.toContain(s.inst("vemmonOption").instanceId);
    expect(s.state.players[0]!.battleArea).toHaveLength(0);
    expect(s.state.players[0]!.trash.some((card) => card.cardId === "BT11-105")).toBe(true);
  });

  it("Security plays a cost-6-or-less Vemmon-text card from trash and adds itself to hand", async () => {
    const s = setup(
      {
        0: { battleArea: [{ card: "BT21-032", as: "attacker", dp: 2000 }] },
        1: {
          security: [{ card: "BT21-098", as: "option" }],
          trash: [{ card: "BT11-065", as: "vemmon" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 0;
    await s.ready();

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[1]!.hand.some((card) => card.instanceId === s.inst("option").instanceId));
    expect(s.state.players[1]!.battleArea[0]!.topCard.instanceId).toBe(s.inst("vemmon").instanceId);
    await settle(() => !observe(s.engine).isAttacking());
    expect(observe(s.engine).isAttacking()).toBe(false);
    expect(s.state.memory).toBe(0);
  });

  it("Security also plays a cost-6-or-less Vemmon-text card from hand", async () => {
    const s = setup(
      {
        0: { battleArea: [{ card: "BT1-009", as: "attacker" }] },
        1: {
          security: [{ card: "BT21-098", as: "option" }],
          hand: [{ card: "BT11-065", as: "vemmon" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 0;
    await s.ready();
    const optionId = s.inst("option").instanceId;
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[1]!.hand.some((card) => card.instanceId === optionId));
    expect(s.state.players[1]!.battleArea.some((p) => p.topCard.instanceId === s.inst("vemmon").instanceId)).toBe(true);
    expect(s.state.players[1]!.hand.some((card) => card.instanceId === s.inst("vemmon").instanceId)).toBe(false);
    await settle(() => !observe(s.engine).isAttacking());
    expect(observe(s.engine).isAttacking()).toBe(false);
    expect(s.state.memory).toBe(0);
  });

  it("does not offer a cost-7-or-more Vemmon-text Digimon from Security", async () => {
    const s = setup(
      {
        0: {
          security: [{ card: "BT21-098", as: "option" }],
          trash: [{ card: "BT21-060", as: "tooExpensive" }],
          deck: ["BT1-001", "BT1-002"],
        },
        1: { battleArea: [{ card: "BT1-009", as: "attacker" }], deck: ["BT1-003", "BT1-004"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.turnSeat = 1;
    s.state.memory = 0;
    await s.ready();
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(
      () => !observe(s.engine).isAttacking() && s.state.players[0]!.hand.some((c) => c.cardId === "BT21-098"),
    );
    expect(s.state.players[0]!.trash.some((card) => card.instanceId === s.inst("tooExpensive").instanceId)).toBe(true);
    expect(s.state.players[0]!.battleArea).toHaveLength(0);
    expect(s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("option").instanceId)).toBe(true);
  });

  it("declines an eligible Security Vemmon-text play and preserves the candidate", async () => {
    const s = setup(
      {
        0: {
          security: [{ card: "BT21-098", as: "option" }],
          trash: [{ card: "BT11-065", as: "vemmon" }],
          deck: ["BT1-001", "BT1-002"],
        },
        1: { battleArea: [{ card: "BT1-009", as: "attacker" }], deck: ["BT1-003", "BT1-004"] },
      },
      { autoAcceptOptional: false, autoSelectCards: true },
    );
    s.state.turnSeat = 1;
    s.state.memory = 0;
    await s.ready();
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    const decision = s.state.pendingDecision;
    expect(decision?.kind).toBe("selectCards");
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: decision!.decisionId,
        response: { kind: "selectCards", instanceIds: [] },
      }),
    ).toEqual({ ok: true });
    await settle(
      () => !observe(s.engine).isAttacking() && s.state.players[0]!.hand.some((c) => c.cardId === "BT21-098"),
    );
    expect(s.state.players[0]!.trash.some((card) => card.instanceId === s.inst("vemmon").instanceId)).toBe(true);
    expect(s.state.players[0]!.battleArea).toHaveLength(0);
    expect(s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("option").instanceId)).toBe(true);
    expect(s.state.memory).toBe(0);
  });
});

describe("BT21-098 Ragnarok Cannon — KB Q&A rulings", () => {
  it("treats a card with [Vemmon] in its name or only in its effect text as a card with [Vemmon] in its text (Q4622)", async () => {
    const preferred: string[] = [];
    const s = setup(
      {
        0: { battleArea: [{ card: "BT1-009", as: "attacker" }] },
        1: {
          security: [{ card: "BT21-098", as: "option" }],
          hand: [
            { card: "BT11-065", as: "effectTextOnly" },
            { card: "BT21-056", as: "named" },
          ],
          trash: [{ card: "BT1-010", as: "unrelated" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, preferInstanceIds: preferred },
    );
    preferred.push(s.inst("unrelated").instanceId, s.inst("effectTextOnly").instanceId);
    s.state.memory = 0;
    await s.ready();

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(
      () =>
        !observe(s.engine).isAttacking() &&
        s.state.players[1]!.hand.some((card) => card.instanceId === s.inst("option").instanceId),
    );

    const offered = s.decisions.flatMap(({ req }) => req.options?.candidateInstanceIds ?? []);
    expect(offered).toContain(s.inst("effectTextOnly").instanceId);
    expect(offered).toContain(s.inst("named").instanceId);
    expect(offered).not.toContain(s.inst("unrelated").instanceId);
    expect(s.state.players[1]!.battleArea.map((permanent) => permanent.topCard.instanceId)).toEqual([
      s.inst("effectTextOnly").instanceId,
    ]);
    expect(s.state.players[1]!.trash.some((card) => card.instanceId === s.inst("unrelated").instanceId)).toBe(true);
  });
});
