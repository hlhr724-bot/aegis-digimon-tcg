import { describe, expect, it } from "vitest";
import { Phase } from "@aegis/shared";
import { observe } from "../../engine/testkit/observe.js";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import "../BT6/BT6-084.js";
import "../BT6/BT6-015.js";
import "./ST12-10.js";
import "./ST12-11.js";
import "./ST12-12.js";
import "../index.js";

describe("ST12-10 Jesmon", () => {
  it("gains Blitz when digivolving", async () => {
    const s = setupEngine(
      { 0: { battleArea: [{ card: "ST12-08", as: "base" }], hand: [{ card: "ST12-10", as: "evolving" }] } },
      { autoOrderTriggers: true },
    );
    s.state.memory = 4;
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("base").permanentId,
        instanceId: s.inst("evolving").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => observe(s.engine).hasKeyword(s.perm("base"), "Blitz"));
    expect(observe(s.engine).hasKeyword(s.perm("base"), "Blitz")).toBe(true);
  });

  it("plays a Sistermon when attacking and gains +3000 DP and Security Attack +1", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "ST12-10", as: "jesmon" }], hand: [{ card: "ST12-12", as: "sister" }] },
        1: { security: ["BT1-001", "BT1-002", "BT1-003"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true },
    );
    const sisterId = s.inst("sister").instanceId;
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("jesmon").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(
      () =>
        s.state.players[0]!.battleArea.some((p) => p.topCard.instanceId === sisterId) &&
        s.perm("jesmon").currentDP === 15000 &&
        observe(s.engine).keywordAmount(s.perm("jesmon"), "SecurityAttack") === 1,
    );
    expect(observe(s.engine).keywordAmount(s.perm("jesmon"), "SecurityAttack")).toBe(1);
    await settle(() => s.state.players[1]!.security.length === 1);
    expect(s.state.players[1]!.security).toHaveLength(1);
  });

  it("does not apply the effect-play bonus a second time in the same turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "ST12-10", as: "jesmon" },
            { card: "BT10-064", as: "base" },
          ],
          hand: [
            { card: "BT1-001", as: "cost" },
            { card: "ST12-12", as: "sister" },
            { card: "ST12-11", as: "gankoomon" },
          ],
          trash: [{ card: "BT13-009", as: "huckmon" }],
        },
        1: { security: ["BT1-001", "BT1-002", "BT1-003"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true },
    );
    s.state.memory = 10;
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("jesmon").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(
      () =>
        s.perm("jesmon").currentDP === 15000 &&
        observe(s.engine).keywordAmount(s.perm("jesmon"), "SecurityAttack") === 1,
    );

    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("base").permanentId,
        instanceId: s.inst("gankoomon").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT13-009"));

    expect(s.perm("jesmon").currentDP).toBe(15000);
    expect(observe(s.engine).keywordAmount(s.perm("jesmon"), "SecurityAttack")).toBe(1);
  });

  it("does not play a non-Sistermon card from hand during its attack effect", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "ST12-10", as: "jesmon" }], hand: [{ card: "ST12-04", as: "notSister" }] },
        1: { security: ["BT1-001"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true },
    );
    const nonSisterId = s.inst("notSister").instanceId;
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("jesmon").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[1]!.security.length === 0);

    expect(s.state.players[0]!.hand.some((card) => card.instanceId === nonSisterId)).toBe(true);
    expect(s.perm("jesmon").currentDP).toBe(s.perm("jesmon").baseDP);
    expect(observe(s.engine).keywordAmount(s.perm("jesmon"), "SecurityAttack")).toBe(0);
  });

  it("does not gain its bonus when another Digimon is played normally", async () => {
    const s = setupEngine({
      0: {
        battleArea: [{ card: "ST12-10", as: "jesmon" }],
        hand: [{ card: "ST12-02", as: "normallyPlayed" }],
      },
    });
    s.state.memory = 2;

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("normallyPlayed").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[0]!.battleArea.length === 2);

    expect(s.perm("jesmon").currentDP).toBe(s.perm("jesmon").baseDP);
    expect(observe(s.engine).keywordAmount(s.perm("jesmon"), "SecurityAttack")).toBe(0);
  });

  it("may decline its attack-time Sistermon play without gaining the effect-play bonus", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "ST12-10", as: "jesmon" }], hand: [{ card: "ST12-12", as: "sister" }] },
        1: { security: ["BT1-001"] },
      },
      { autoOrderTriggers: true },
    );
    const sisterId = s.inst("sister").instanceId;
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("jesmon").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    const pending = s.state.pendingDecision!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: pending.decisionId,
        response: { kind: "selectCards", instanceIds: [] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision === undefined);
    expect(s.state.players[0]!.hand.some((card) => card.instanceId === sisterId)).toBe(true);
    expect(s.perm("jesmon").currentDP).toBe(s.perm("jesmon").baseDP);
    expect(observe(s.engine).keywordAmount(s.perm("jesmon"), "SecurityAttack")).toBe(0);
  });

  it("ends the Main phase after its Blitz attack when memory has crossed", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "ST12-08", as: "jesmon" }],
          hand: [
            { card: "ST12-10", as: "evolving" },
            { card: "ST12-12", as: "sister" },
          ],
          deck: ["ST12-01"],
        },
        1: { security: ["BT1-001", "BT1-002"], deck: ["ST12-01"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true },
    );
    s.state.isFirstPlayersFirstTurn = true;
    s.state.memory = 3;

    const turn = s.engine.runOneTurn();
    const mainPhase = (s.engine as unknown as { mainPhase: { isOpen: boolean } }).mainPhase;
    await settle(() => mainPhase.isOpen, 5000);
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("jesmon").permanentId,
        instanceId: s.inst("evolving").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.engine.hasAcceptedBlitzAttack(s.perm("jesmon").permanentId), 5000);
    expect(s.state.memory).toBe(-1);
    expect(mainPhase.isOpen).toBe(true);
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("jesmon").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });

    await settle(() => !mainPhase.isOpen, 5000);
    expect(mainPhase.isOpen).toBe(false);
    await turn;
  });

  it("asks once before Blitz and consumes the opportunity after the attack", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "ST12-08", as: "jesmon" }],
          hand: [{ card: "ST12-10", as: "evolving" }],
          deck: ["ST12-01"],
        },
        1: { security: ["BT1-001", "BT1-002"], deck: ["ST12-01"] },
      },
      { autoOrderTriggers: true },
    );
    s.state.isFirstPlayersFirstTurn = true;
    s.state.memory = 3;

    const turn = s.engine.runOneTurn();
    const mainPhase = (s.engine as unknown as { mainPhase: { isOpen: boolean } }).mainPhase;
    await settle(() => mainPhase.isOpen);
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("jesmon").permanentId,
        instanceId: s.inst("evolving").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "optional");

    const blitzDecision = s.state.pendingDecision!;
    expect(JSON.parse(blitzDecision.payloadJson)).toMatchObject({ promptKey: "activateBlitz" });
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: blitzDecision.decisionId,
        response: { kind: "optional", accept: true },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.engine.hasAcceptedBlitzAttack(s.perm("jesmon").permanentId));

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("jesmon").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "optional" || !mainPhase.isOpen);
    const attackDecision = s.state.pendingDecision;
    const declineResult =
      attackDecision === undefined
        ? { ok: true }
        : s.engine.applyIntent(0, {
            type: "respondDecision",
            decisionId: attackDecision.decisionId,
            response: { kind: "optional", accept: false },
          });
    expect(declineResult).toEqual({ ok: true });
    await settle(() => !mainPhase.isOpen);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("jesmon").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: false, reason: "wrong-phase" });
    await turn;
  });

  it("ends the turn when the player declines Blitz", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "ST12-08", as: "jesmon" }],
          hand: [{ card: "ST12-10", as: "evolving" }],
          deck: ["ST12-01"],
        },
        1: { security: ["BT1-001"], deck: ["ST12-01"] },
      },
      { autoOrderTriggers: true },
    );
    s.state.isFirstPlayersFirstTurn = true;
    s.state.memory = 3;

    const turn = s.engine.runOneTurn();
    const mainPhase = (s.engine as unknown as { mainPhase: { isOpen: boolean } }).mainPhase;
    await settle(() => mainPhase.isOpen);
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("jesmon").permanentId,
        instanceId: s.inst("evolving").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "optional");
    const pending = s.state.pendingDecision!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: pending.decisionId,
        response: { kind: "optional", accept: false },
      }),
    ).toEqual({ ok: true });
    await settle(() => !mainPhase.isOpen);
    await turn;
  });

  it("does not reopen Blitz when an inherited effect unsuspends Jesmon during that attack", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT6-015", as: "jesmonBase" },
            { card: "BT6-082", as: "sistermon" },
          ],
          hand: [{ card: "ST12-10", as: "jesmon" }],
          deck: ["ST12-01"],
        },
        1: { security: ["BT1-001", "BT1-002"], deck: ["ST12-01"] },
      },
      {
        autoAcceptOptional: true,
        autoOrderTriggers: true,
        autoSelectCards: true,
      },
    );
    s.state.isFirstPlayersFirstTurn = true;
    s.state.memory = 3;

    const turn = s.engine.runOneTurn();
    const mainPhase = (s.engine as unknown as { mainPhase: { isOpen: boolean } }).mainPhase;
    await settle(() => mainPhase.isOpen);
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("jesmonBase").permanentId,
        instanceId: s.inst("jesmon").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.engine.hasAcceptedBlitzAttack(s.perm("jesmonBase").permanentId));
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("jesmonBase").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });

    await settle(() => !mainPhase.isOpen);
    expect(s.perm("jesmonBase").isSuspended).toBe(false);
    expect(s.state.pendingDecision).toBeUndefined();
    await turn;
  });

  it("keeps the Main phase open when a Blitz attack restores memory", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "ST12-08", as: "jesmon" },
            { card: "ST12-03", as: "secondAttacker" },
          ],
          hand: [
            { card: "ST12-10", as: "evolving" },
            { card: "BT6-084", as: "sistermonCiel" },
            { card: "ST12-04", as: "playAfterBlitz" },
          ],
          deck: ["ST12-01"],
        },
        1: { security: ["BT1-001", "BT1-002", "BT1-003", "BT1-004", "BT1-005"], deck: ["ST12-01"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true },
    );
    s.state.isFirstPlayersFirstTurn = true;
    s.state.memory = 3;

    const turn = s.engine.runOneTurn();
    const mainPhase = (s.engine as unknown as { mainPhase: { isOpen: boolean } }).mainPhase;
    await settle(() => mainPhase.isOpen);
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("jesmon").permanentId,
        instanceId: s.inst("evolving").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.memory === -1 && s.engine.hasAcceptedBlitzAttack(s.perm("jesmon").permanentId));

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("jesmon").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(
      () =>
        s.state.memory === 0 &&
        !s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("sistermonCiel").instanceId) &&
        !(s.engine as unknown as { combat: { isAttacking: boolean } }).combat.isAttacking &&
        s.state.pendingDecision === undefined,
      5000,
    );

    expect(mainPhase.isOpen).toBe(true);
    expect(s.state.phase).toBe(Phase.Main);
    expect(s.state.turnSeat).toBe(0);
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("secondAttacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => !(s.engine as unknown as { combat: { isAttacking: boolean } }).combat.isAttacking);
    expect(
      s.engine.applyIntent(0, {
        type: "playCard",
        instanceId: s.inst("playAfterBlitz").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(
      () => !s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("playAfterBlitz").instanceId),
    );
    await turn;
  });
});

describe("ST12-10 Jesmon — KB Q&A rulings", () => {
  it("gets +3000 DP and Security Attack +1 for the same attack when its attack effect plays a Sistermon (Q757)", async () => {
    async function attackWithHand(handCard: string) {
      const s = setupEngine(
        {
          0: { battleArea: [{ card: "ST12-10", as: "jesmon" }], hand: [{ card: handCard, as: "handCard" }] },
          1: { security: ["BT1-001", "BT1-002", "BT1-003"] },
        },
        { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true },
      );
      expect(
        s.engine.applyIntent(0, {
          type: "attack",
          attackerPermanentId: s.perm("jesmon").permanentId,
          target: { kind: "player" },
        }),
      ).toEqual({ ok: true });
      await settle(
        () =>
          s.state.pendingDecision === undefined &&
          !(s.engine as unknown as { combat: { isAttacking: boolean } }).combat.isAttacking &&
          s.state.players[1]!.security.length < 3,
      );
      return s;
    }

    const withSistermon = await attackWithHand("ST12-12");
    expect(withSistermon.state.players[0]!.battleArea.some((p) => p.topCard.cardId === "ST12-12")).toBe(true);
    expect(withSistermon.perm("jesmon").currentDP).toBe(withSistermon.perm("jesmon").baseDP + 3000);
    expect(withSistermon.state.players[1]!.security).toHaveLength(1);

    const withoutSistermon = await attackWithHand("ST12-04");
    expect(withoutSistermon.perm("jesmon").currentDP).toBe(withoutSistermon.perm("jesmon").baseDP);
    expect(withoutSistermon.state.players[1]!.security).toHaveLength(2);
  });
});
