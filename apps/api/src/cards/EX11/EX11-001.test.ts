import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "../../engine/effects/interpreter.js";
import { advance } from "../../engine/testkit/advance.js";
import { assertNoLoudGap, setupEngine, settle } from "../../engine/testkit/harness.js";
import "../BT22/BT22-070.js";
import "./EX11-001.js";
import "./EX11-010.js";
import "./EX11-011.js";

describe("EX11-001 Koromon", () => {
  it("compiles its inherited once-per-turn attack digivolution permission", () => {
    const compiled = runtimeCompiledCard("EX11-001");
    expect(compiled!.coverage).toBe("full");
    expect(compiled!.residual).toEqual([]);
    expect(compiled!.effects).toContainEqual(
      expect.objectContaining({
        trigger: "WhenAttacking",
        isInherited: true,
        frequency: "OncePerTurn",
        actions: [
          expect.objectContaining({
            kind: "Digivolve",
            optional: true,
            payCost: true,
            from: ["hand"],
            into: {
              controllerDefault: "mine",
              kind: ["Digimon"],
              nameOrTrait: [
                { tokens: ["Tyrannomon"], match: "name" },
                { tokens: ["Dinosaur"], match: "trait" },
              ],
            },
          }),
        ],
      }),
    );
  });

  it("pays the printed cost to digivolve its realistic Reptile stack into a Dinosaur", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX11-008", as: "host", under: ["EX11-001"], dp: 20_000 }],
          hand: [{ card: "BT1-015", as: "greymon" }],
          deck: ["BT1-009", "BT1-010", "BT1-009", "BT1-010"],
        },
        1: { battleArea: [{ card: "BT1-012", as: "target", suspended: true, dp: 3_000 }] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true },
    );
    s.state.memory = 10;
    await s.ready();

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("host").permanentId,
        target: { kind: "permanent", permanentId: s.perm("target").permanentId },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("host").topCard.instanceId === s.inst("greymon").instanceId);

    expect(s.perm("host").stack.map((card) => card.cardId)).toEqual(["EX11-001", "EX11-008"]);
    expect(s.state.memory).toBe(8);
    expect(s.state.players[0]!.deck.map((card) => card.cardId)).toEqual(["BT1-010", "BT1-009", "BT1-010"]);
    expect(s.state.players[0]!.hand.map((card) => card.cardId)).toContain("BT1-009");
    assertNoLoudGap(s);
  });

  it("may decline the inherited attack digivolution", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX11-008", as: "host", under: ["EX11-001"], dp: 20_000 }],
          hand: [{ card: "BT1-015", as: "greymon" }],
        },
        1: { battleArea: [{ card: "BT1-012", as: "target", suspended: true, dp: 3_000 }] },
      },
      { autoDeclineOptional: true, autoOrderTriggers: true },
    );
    s.state.memory = 10;
    await s.ready();

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("host").permanentId,
        target: { kind: "permanent", permanentId: s.perm("target").permanentId },
      }),
    ).toEqual({ ok: true });
    await settle();

    expect(s.perm("host").topCard.cardId).toBe("EX11-008");
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("greymon").instanceId);
    expect(s.state.memory).toBe(10);
    assertNoLoudGap(s);
  });

  it("refuses once in the current turn, then offers again on the next own turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX11-008", as: "host", under: ["EX11-001"], dp: 20_000 }],
          hand: [{ card: "BT1-015", as: "greymon" }],
          deck: ["BT1-009", "BT1-010", "BT1-009", "BT1-010"],
        },
        1: { deck: ["BT1-011", "BT1-012"], security: ["BT1-013"] },
      },
      { autoAcceptOptional: false, autoSelectCards: true, autoOrderTriggers: true },
    );
    s.state.memory = 10;
    const loop = s.engine.startTurnLoop();
    await s.ready();
    await advance(s.engine).waitForMainPhase(0);

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("host").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: s.state.pendingDecision!.decisionId,
        response: { kind: "selectCards", instanceIds: [] },
      }),
    ).toEqual({ ok: true });
    await settle();
    expect(s.perm("host").topCard.cardId).toBe("EX11-008");
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("greymon").instanceId);

    advance(s.engine).endMainPhaseIfOpen(0);
    await advance(s.engine).waitForMainPhase(1);
    advance(s.engine).endMainPhaseIfOpen(1);
    await advance(s.engine).waitForMainPhase(0);
    const memoryBeforeSecondAttack = s.state.memory;
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("host").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: s.state.pendingDecision!.decisionId,
        response: { kind: "selectCards", instanceIds: [s.decisions.at(-1)!.req.options!.candidateInstanceIds![0]!] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("host").topCard.instanceId === s.inst("greymon").instanceId);
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).not.toContain(s.inst("greymon").instanceId);
    expect(s.state.memory).toBe(memoryBeforeSecondAttack - 2);
    s.engine.applyIntent(1, { type: "surrender" });
    await loop;
    assertNoLoudGap(s);
  });

  it("does not offer a legal-level card outside the Tyrannomon-name and Dinosaur-trait filter", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX11-008", as: "host", under: ["EX11-001"], dp: 20_000 }],
          hand: [{ card: "BT1-014", as: "birdramon" }],
        },
        1: { battleArea: [{ card: "BT1-012", as: "target", suspended: true, dp: 3_000 }] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true },
    );
    s.state.memory = 10;
    await s.ready();

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("host").permanentId,
        target: { kind: "permanent", permanentId: s.perm("target").permanentId },
      }),
    ).toEqual({ ok: true });
    await settle();

    expect(s.perm("host").topCard.cardId).toBe("EX11-008");
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("birdramon").instanceId);
    expect(s.state.memory).toBe(10);
    assertNoLoudGap(s);
  });

  it("uses the inherited effect only once per turn after the first evolution keeps Koromon in the stack", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX11-008", as: "host", under: ["EX11-001"], dp: 20_000 }],
          hand: [
            { card: "BT1-015", as: "greymon" },
            { card: "EX11-010", as: "master" },
          ],
          deck: ["BT1-009", "BT1-010", "BT1-009", "BT1-010", "BT1-009", "BT1-010", "BT1-009", "BT1-010"],
        },
        1: {
          battleArea: [
            { card: "BT1-012", as: "firstTarget", suspended: true, dp: 3_000 },
            { card: "BT1-014", as: "secondTarget", suspended: true, dp: 3_000 },
          ],
          deck: ["BT1-009", "BT1-010", "BT1-009", "BT1-010", "BT1-009", "BT1-010"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true },
    );
    s.state.memory = 10;
    await s.ready();
    const firstTargetId = s.perm("firstTarget").permanentId;

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("host").permanentId,
        target: { kind: "permanent", permanentId: firstTargetId },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("host").topCard.instanceId === s.inst("greymon").instanceId);
    await settle(() => !s.state.players[1]!.battleArea.some((permanent) => permanent.permanentId === firstTargetId));
    expect(s.state.memory).toBe(8);

    expect(s.perm("host").topCard.instanceId).toBe(s.inst("greymon").instanceId);
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("master").instanceId);
    expect(s.state.memory).toBe(8);
    assertNoLoudGap(s);
  });

  it("exposes the derived When Digivolving prompt after a peer attack digivolution", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT22-070", as: "host", under: ["EX11-001", "EX11-007", "EX11-009"], dp: 20_000 }],
          hand: [
            { card: "EX11-010", as: "master" },
            { card: "EX11-011", as: "dino" },
          ],
        },
        1: { battleArea: [{ card: "BT1-009", as: "target", dp: 3_000 }], security: 5 },
      },
      { autoAcceptOptional: false, autoSelectCards: false, autoChooseOption: true, autoOrderTriggers: false },
    );
    s.state.memory = 10;
    await s.ready();

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("host").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "orderTriggers");
    const attackOrder = s.state.pendingDecision!;
    const attackPayload = JSON.parse(attackOrder.payloadJson) as { triggerCardIds: string[]; triggerKeys: string[] };
    const attackIds = attackPayload.triggerCardIds;
    const attackKeys = attackPayload.triggerKeys;
    const peerIndex = attackIds.findIndex((cardId) => cardId === "BT22-070");
    expect(attackIds).toContain("EX11-001");
    expect(peerIndex).toBeGreaterThanOrEqual(0);
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: attackOrder.decisionId,
        response: { kind: "orderTriggers", order: [attackKeys[peerIndex]!] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: s.state.pendingDecision!.decisionId,
        response: {
          kind: "selectCards",
          instanceIds: s.decisions.at(-1)!.req.options!.candidateInstanceIds!.slice(0, 1),
        },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("host").topCard.cardId === "EX11-010");
    await settle(() => s.decisions.some(({ req }) => req.sourceCardId === "EX11-010" && req.kind === "chooseTargets"));
    expect(s.events.some((event) => event.kind === "effectTriggered" && event.sourceCardId === "EX11-010")).toBe(false);
    expect(s.state.pendingDecision?.kind).toBe("chooseTargets");
    expect(s.decisions.at(-1)!.req.options).toMatchObject({ min: 0, max: 1, purpose: "optionalTarget" });
    expect(JSON.parse(s.state.pendingDecision!.payloadJson)).toMatchObject({ timing: "WhenDigivolving" });
    expect(s.perm("host").stack.map((card) => card.cardId)).toEqual(["EX11-001", "EX11-007", "EX11-009", "BT22-070"]);
    expect(s.perm("host").topCard.cardId).toBe("EX11-010");
    expect(s.state.players[1]!.battleArea).toHaveLength(1);
    expect(s.state.memory).toBe(6);
    const derivedDecision = s.state.pendingDecision!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: derivedDecision.decisionId,
        response: { kind: "chooseTargets", instanceIds: [] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    expect(JSON.parse(s.state.pendingDecision!.payloadJson)).toMatchObject({ timing: "WhenAttacking" });
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: s.state.pendingDecision!.decisionId,
        response: {
          kind: "selectCards",
          instanceIds: s.decisions.at(-1)!.req.options!.candidateInstanceIds!.slice(0, 1),
        },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("host").topCard.cardId === "EX11-011");
    expect(s.state.memory).toBe(1);
    expect(s.perm("host").stack.map((card) => card.cardId)).toEqual([
      "EX11-001",
      "EX11-007",
      "EX11-009",
      "BT22-070",
      "EX11-010",
    ]);
    assertNoLoudGap(s);
  });
});

describe("EX11-001 Koromon — KB Q&A rulings", () => {
  it("activates the digivolved Digimon's [When Digivolving] effect before the remaining attack-digivolve effect (Q5787)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT22-070", as: "host", under: ["EX11-001", "EX11-007", "EX11-009"], dp: 20_000 }],
          hand: [
            { card: "EX11-010", as: "master" },
            { card: "EX11-011", as: "dino" },
          ],
        },
        1: { battleArea: [{ card: "BT1-009", as: "target", dp: 3_000 }], security: 5 },
      },
      { autoSelectCards: false, autoChooseOption: true, preferTriggerKeys: ["BT22-070"] },
    );
    s.state.memory = 10;
    await s.ready();

    const offeredTimings: string[] = [];
    async function answerNextOptional(accept: boolean): Promise<void> {
      await settle(() => s.state.pendingDecision?.kind === "selectCards");
      const decision = s.state.pendingDecision!;
      offeredTimings.push((JSON.parse(decision.payloadJson) as { timing: string }).timing);
      expect(
        s.engine.applyIntent(0, {
          type: "respondDecision",
          decisionId: decision.decisionId,
          response: {
            kind: "selectCards",
            instanceIds: accept ? s.decisions.at(-1)!.req.options!.candidateInstanceIds!.slice(0, 1) : [],
          },
        }),
      ).toEqual({ ok: true });
    }

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("host").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await answerNextOptional(true);
    await settle(() => s.perm("host").topCard.cardId === "EX11-010");
    await settle(() => s.state.pendingDecision?.kind === "chooseTargets");
    const derived = s.state.pendingDecision!;
    const derivedRequest = s.decisions.find(({ req }) => req.decisionId === derived.decisionId)!.req;
    expect(derivedRequest.options).toMatchObject({ min: 0, max: 1, purpose: "optionalTarget" });
    offeredTimings.push((JSON.parse(derived.payloadJson) as { timing: string }).timing);
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: derived.decisionId,
        response: { kind: "chooseTargets", instanceIds: [] },
      }),
    ).toEqual({ ok: true });
    expect(s.state.players[1]!.battleArea).toHaveLength(1);
    await answerNextOptional(true);
    await settle(() => s.perm("host").topCard.cardId === "EX11-011");

    expect(offeredTimings).toEqual(["WhenAttacking", "WhenDigivolving", "WhenAttacking"]);
    expect(s.perm("host").stack.map((card) => card.cardId)).toEqual([
      "EX11-001",
      "EX11-007",
      "EX11-009",
      "BT22-070",
      "EX11-010",
    ]);
    assertNoLoudGap(s);
  });
});
