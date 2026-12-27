import { describe, expect, it } from "vitest";
import { observe } from "../../engine/testkit/observe.js";
import { advance } from "../../engine/testkit/advance.js";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import { compiled } from "./BT20-036.js";
import "./index.js";
import "../P/P-221.js";
import "../BT13/BT13-087.js";
import "../BT16/BT16-036.js";

describe("BT20-036 BanchoLeomon", () => {
  it("de-digivolves and lowers DP on entry, then DNA-digivolves this Digimon with another before the attack", () => {
    expect(compiled.digivolutionRequirement).toEqual([{ level: 5, traits: ["ACCEL"], cost: 3, isAlternate: true }]);
    for (const trigger of ["OnPlay", "WhenDigivolving"] as const) {
      expect(compiled.effects.find((entry) => entry.trigger === trigger)).toMatchObject({
        actions: [
          { kind: "DeDigivolve", amount: 2 },
          { kind: "ModifyDP", amount: -5000, duration: "untilOpponentTurnEnd" },
        ],
      });
    }
    expect(compiled.effects.find((entry) => entry.trigger === "EndOfYourTurn")).toMatchObject({
      actions: [
        {
          kind: "DnaDigivolve",
          materials: { count: 2, includeRef: "self" },
          into: { nameOrTrait: [{ tokens: ["Chaosmon"], match: "name" }] },
          optional: true,
          bindResultAs: "dnaDigivolvedByThisEffect",
        },
        {
          kind: "Attack",
          optional: true,
          target: { filter: { boundRef: "dnaDigivolvedByThisEffect" } },
          condition: { kind: "bindingExists", ref: "dnaDigivolvedByThisEffect" },
        },
      ],
    });
    expect(compiled.effects.find((entry) => entry.isInherited)).toMatchObject({
      trigger: "OpponentsTurn",
      frequency: "OncePerTurn",
      actions: [{ kind: "SubTrigger", event: "whenOpponentAttacks" }],
    });
  });

  it("reduces its play cost by 5 with ACCEL, then applies De-Digivolve 2 and -5000 DP", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT20-030", as: "accel" }],
          hand: [{ card: "BT20-036", as: "bancho" }],
          deck: Array(5).fill("BT1-010"),
        },
        1: {
          deck: Array(5).fill("BT1-010"),
          battleArea: [{ card: "BT20-035", dp: 10000, under: ["BT20-032", "BT20-034"], as: "target" }],
        },
      },
      { autoSelectCards: true },
    );
    s.state.memory = 10;
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("bancho").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.perm("target").stack.length === 0 && s.perm("target").currentDP === 1000);
    expect(s.state.memory).toBe(3);
    expect(s.perm("target").topCard.cardId).toBe("BT20-032");
    expect(s.perm("target").currentDP).toBe(1000);
    advance(s.engine).endMainPhaseIfOpen(0);
    await advance(s.engine).waitForMainPhase(1);
    expect(s.perm("target").currentDP).toBe(1000);
    advance(s.engine).endMainPhaseIfOpen(1);
    await advance(s.engine).waitForMainPhase(0);
    expect(s.perm("target").currentDP).toBe(6000);
    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("publicly evolves from a level-5 ACCEL Digimon and refuses the non-ACCEL play reduction", async () => {
    const evolved = setupEngine({
      0: { battleArea: [{ card: "BT20-033", as: "loader" }], hand: [{ card: "BT20-036", as: "bancho" }] },
      1: { battleArea: [{ card: "BT20-035", dp: 10000, under: ["BT20-032", "BT20-034"], as: "target" }] },
    });
    evolved.state.memory = 3;
    expect(
      evolved.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: evolved.perm("loader").permanentId,
        instanceId: evolved.inst("bancho").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(
      () => evolved.perm("loader").topCard.cardId === "BT20-036" && evolved.state.pendingDecision === undefined,
    );
    expect(evolved.perm("loader").stack.map((card) => card.cardId)).toEqual(["BT20-033"]);
    expect(evolved.state.memory).toBe(-1);
    expect(evolved.perm("target").stack).toHaveLength(0);
    expect(evolved.perm("target").topCard.cardId).toBe("BT20-032");
    expect(evolved.perm("target").currentDP).toBe(1000);

    const refused = setupEngine({
      0: { battleArea: [{ card: "BT20-010", as: "ordinary" }], hand: [{ card: "BT20-036", as: "bancho" }] },
    });
    refused.state.memory = 7;
    expect(refused.engine.applyIntent(0, { type: "playCard", instanceId: refused.inst("bancho").instanceId })).toEqual({
      ok: true,
    });
    await settle(
      () =>
        refused.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT20-036") &&
        refused.state.pendingDecision === undefined,
    );
    expect(refused.state.memory).toBe(-5);

    const invalidEvolution = setupEngine({
      0: { battleArea: [{ card: "BT20-035", as: "nonAccelLevel5" }], hand: [{ card: "BT20-036", as: "bancho" }] },
    });
    invalidEvolution.state.memory = 3;
    expect(
      invalidEvolution.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: invalidEvolution.perm("nonAccelLevel5").permanentId,
        instanceId: invalidEvolution.inst("bancho").instanceId,
        useAlternateCost: true,
      }),
    ).toEqual({ ok: false, reason: "invalid-evolution" });

    const breeding = setupEngine({
      0: { breeding: { card: "BT20-033", as: "breedingAccel" }, hand: [{ card: "BT20-036", as: "bancho" }] },
    });
    breeding.state.memory = 3;
    expect(
      breeding.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: breeding.perm("breedingAccel").permanentId,
        instanceId: breeding.inst("bancho").instanceId,
        useAlternateCost: true,
      }),
    ).toEqual({ ok: true });
    await settle(() => breeding.perm("breedingAccel").topCard.cardId === "BT20-036");
    expect(breeding.state.memory).toBe(0);
    expect(breeding.perm("breedingAccel").inBreeding).toBe(true);
  });

  it("redirects an opposing attack to the inherited host once on the opponent's turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT4-091", dp: 15000, as: "host", under: ["BT20-036"] }],
          security: ["BT1-010", "BT1-010"],
          deck: ["BT1-010", "BT1-010", "BT1-010", "BT1-010", "BT1-010"],
        },
        1: {
          battleArea: [
            { card: "BT20-010", dp: 1000, as: "attacker" },
            { card: "BT20-010", dp: 3000, as: "secondAttacker" },
          ],
          deck: ["BT1-010", "BT1-010", "BT1-010", "BT1-010", "BT1-010"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await advance(s.engine).waitForMainPhase(1);
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.events.some((event) => event.kind === "combatResolved") && !observe(s.engine).isAttacking());
    expect(s.state.players[1]!.battleArea).toHaveLength(1);
    expect(s.state.players[0]!.security).toHaveLength(2);
    expect(s.perm("secondAttacker")).toBeDefined();
    expect(s.state.players[0]!.battleArea).toContain(s.perm("host"));
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("secondAttacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.security.length === 1 && !observe(s.engine).isAttacking());
    expect(s.perm("secondAttacker")).toBeDefined();
    expect(s.state.players[0]!.security).toHaveLength(1);
    advance(s.engine).endMainPhaseIfOpen(1);
    await advance(s.engine).waitForMainPhase(0);
    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("resets inherited attack redirection on a later opponent turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT4-091", dp: 15000, as: "host", under: ["BT20-036"] }],
          security: ["BT1-010", "BT1-010", "BT1-010"],
          deck: ["BT1-010", "BT1-010", "BT1-010"],
        },
        1: {
          battleArea: [
            { card: "BT20-010", dp: 1000, as: "firstAttacker" },
            { card: "BT20-010", dp: 1000, as: "secondAttacker" },
          ],
          deck: ["BT1-010", "BT1-010", "BT1-010"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 10;
    await s.ready();
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await advance(s.engine).waitForMainPhase(1);
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("firstAttacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => !observe(s.engine).isAttacking() && s.state.players[1]!.battleArea.length === 1);
    expect(s.state.players[0]!.security).toHaveLength(3);
    expect(s.perm("host").isSuspended).toBe(false);
    advance(s.engine).endMainPhaseIfOpen(1);
    await advance(s.engine).waitForMainPhase(0);
    expect(s.perm("host").isSuspended).toBe(false);
    advance(s.engine).endMainPhaseIfOpen(0);
    await advance(s.engine).waitForMainPhase(1);
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("secondAttacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => !observe(s.engine).isAttacking() && s.state.players[1]!.battleArea.length === 0);
    expect(s.state.players[0]!.security).toHaveLength(3);
    expect(s.perm("host").isSuspended).toBe(false);
    advance(s.engine).endMainPhaseIfOpen(1);
    await advance(s.engine).waitForMainPhase(0);
    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("DNA digivolves itself with another Digimon at turn end, then attacks", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT20-036", as: "bancho" },
            { card: "BT13-087", as: "purpleMega" },
          ],
          hand: [{ card: "P-221", as: "chaosmon" }],
        },
        1: {
          battleArea: [{ card: "BT20-010", dp: 1000, suspended: true, as: "target" }],
          security: ["BT1-010", "BT1-010", "BT1-010", "BT1-010", "BT1-010"],
          deck: ["BT1-010", "BT1-010", "BT1-010", "BT1-010", "BT1-010"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 5;
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(
      () =>
        s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "P-221") &&
        s.state.players[1]!.battleArea.length === 0,
    );
    expect(
      s.decisions
        .filter(
          ({ req }) =>
            (req.kind === "optional" || req.options?.purpose === "optionalTarget") && req.sourceCardId === "BT20-036",
        )
        .map(({ req }) => req.options?.effectTextPart),
    ).toEqual([
      "[End of Your Turn] This Digimon and any of your other Digimon may DNA digivolve into a Digimon card with [Chaosmon] in its name in the hand.",
      "Then, the DNA digivolved Digimon may attack.",
    ]);
    expect(s.state.players[0]!.battleArea).toHaveLength(1);
    await advance(s.engine).waitForMainPhase(1);
    expect(s.engine.applyIntent(1, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("may decline the End of Your Turn DNA digivolution and attack", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT20-036", as: "bancho" },
            { card: "BT13-087", as: "partner" },
          ],
          hand: [{ card: "P-221", as: "chaosmon" }],
          deck: ["BT1-010", "BT1-010"],
        },
        1: { battleArea: [{ card: "BT20-010", dp: 1000, suspended: true, as: "target" }], deck: ["BT1-010"] },
      },
      { autoDeclineOptional: true, autoSelectCards: true },
    );
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await turn;
    expect(s.perm("bancho").topCard.cardId).toBe("BT20-036");
    expect(s.perm("partner").topCard.cardId).toBe("BT13-087");
    expect(s.events.some((event) => event.kind === "attackDeclared")).toBe(false);
  });

  it("does not declare a second End of Your Turn attack while the first copy's attack is resolving", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT20-036", as: "first" },
            { card: "BT20-036", as: "second" },
            { card: "BT13-087", as: "firstPartner" },
            { card: "BT20-058", as: "secondPartner" },
          ],
          hand: [
            { card: "P-221", as: "firstChaosmon" },
            { card: "BT16-036", as: "secondChaosmon" },
            { card: "BT1-010", as: "playable" },
          ],
          deck: ["BT1-010", "BT1-010", "BT1-010", "BT1-010"],
        },
        1: { security: ["BT1-010", "BT1-010", "BT1-010"], deck: ["BT1-010", "BT1-010", "BT1-010"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true, preferInstanceIds: preferred },
    );
    const firstBanchoCardId = s.perm("first").topCard.instanceId;
    const firstPartnerCardId = s.perm("firstPartner").topCard.instanceId;
    const secondBanchoCardId = s.perm("second").topCard.instanceId;
    const secondPartnerCardId = s.perm("secondPartner").topCard.instanceId;
    preferred.push(s.perm("firstPartner").permanentId, s.perm("secondPartner").permanentId);
    s.state.memory = 3;
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await turn;
    const results = s.state.players[0]!.battleArea.filter((permanent) =>
      ["P-221", "BT16-036"].includes(permanent.topCard.cardId),
    );
    expect(results).toHaveLength(2);
    expect(
      results.some(
        (permanent) =>
          permanent.stack.some((card) => card.instanceId === firstBanchoCardId) &&
          permanent.stack.some((card) => card.instanceId === firstPartnerCardId),
      ),
    ).toBe(true);
    expect(
      results.some(
        (permanent) =>
          permanent.stack.some((card) => card.instanceId === secondBanchoCardId) &&
          permanent.stack.some((card) => card.instanceId === secondPartnerCardId),
      ),
    ).toBe(true);
    expect(s.state.players[0]!.hand.filter((card) => ["P-221", "BT16-036"].includes(card.cardId))).toHaveLength(0);
    expect(s.events.filter((event) => event.kind === "attackDeclared")).toHaveLength(1);
  });

  it("exposes the DNA result's When Digivolving and When Attacking effects as one player-ordered pool", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT20-036", as: "bancho" },
            { card: "BT13-087", as: "partner" },
          ],
          hand: [{ card: "P-221", as: "chaosmon" }],
          deck: ["BT1-010", "BT1-011"],
        },
        1: {
          battleArea: [{ card: "BT20-010", dp: 25000, as: "target" }],
          security: ["BT1-010", "BT1-011"],
          deck: ["BT1-012", "BT20-004"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: false },
    );
    s.state.memory = 3;
    await s.ready();
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(() => s.state.pendingDecision?.kind === "orderTriggers");
    expect(s.events.some((event) => event.kind === "attackDeclared")).toBe(true);
    expect(s.state.players[1]!.security).toHaveLength(2);
    const firstRequest = s.decisions.find(({ req }) => req.decisionId === s.state.pendingDecision?.decisionId)!.req;
    if (firstRequest.kind !== "orderTriggers") throw new Error("DNA attack trigger order decision missing");
    expect(firstRequest.options?.triggerCardIds).toEqual(["P-221", "P-221", "P-221"]);
    const keys = firstRequest.options?.triggerKeys ?? [];
    expect(keys).toHaveLength(3);
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: firstRequest.decisionId,
        response: { kind: "orderTriggers", order: [keys[0]!] },
      }),
    ).toEqual({ ok: true });
    await settle(
      () =>
        s.state.pendingDecision?.kind === "orderTriggers" &&
        s.state.pendingDecision.decisionId !== firstRequest.decisionId,
    );
    const secondRequest = s.decisions.find(({ req }) => req.decisionId === s.state.pendingDecision?.decisionId)!.req;
    if (secondRequest.kind !== "orderTriggers") throw new Error("second DNA trigger order decision missing");
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: secondRequest.decisionId,
        response: { kind: "orderTriggers", order: [keys[1]!] },
      }),
    ).toEqual({ ok: true });
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(
      () => s.state.pendingDecision === undefined && s.events.some((event) => event.kind === "securityChecked"),
    );
    expect(s.state.pendingDecision).toBeUndefined();
    await turn;
    expect(s.state.pendingDecision).toBeUndefined();
    expect(s.state.players[0]!.battleArea).toHaveLength(1);
    expect(s.state.players[0]!.battleArea[0]!.topCard.cardId).toBe("P-221");
    expect(s.state.players[1]!.battleArea[0]!.currentDP).toBe(5000);
  });
});

describe("BT20-036 BanchoLeomon — KB Q&A rulings", () => {
  it("lets the player order the DNA result's [When Digivolving] and [When Attacking] effects after the End of Your Turn attack (Q4345)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT20-036", as: "bancho" },
            { card: "BT13-087", as: "partner" },
          ],
          hand: [{ card: "P-221", as: "chaosmon" }],
          deck: ["BT1-010", "BT1-011"],
        },
        1: {
          battleArea: [{ card: "BT20-010", dp: 25000, as: "target" }],
          security: ["BT1-010", "BT1-011"],
          deck: ["BT1-012", "BT20-004"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: false },
    );
    s.state.memory = 3;
    await s.ready();
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await settle(() => s.state.pendingDecision?.kind === "orderTriggers");
    expect(s.events.some((event) => event.kind === "attackDeclared")).toBe(true);
    const pool = s.decisions.find(({ req }) => req.decisionId === s.state.pendingDecision?.decisionId)!.req;
    if (pool.kind !== "orderTriggers") throw new Error("simultaneous trigger order decision missing");
    const timings = pool.options?.triggerTimings ?? [];
    expect([...timings].sort()).toEqual(["WhenAttacking", "WhenDigivolving", "WhenDigivolving"]);
    const whenAttackingKey = pool.options!.triggerKeys![timings.indexOf("WhenAttacking")]!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: pool.decisionId,
        response: { kind: "orderTriggers", order: [whenAttackingKey] },
      }),
    ).toEqual({ ok: true });
    await settle(
      () => s.state.pendingDecision?.kind === "orderTriggers" && s.state.pendingDecision.decisionId !== pool.decisionId,
    );
    expect(s.perm("target").currentDP).toBe(15000);
    const remaining = s.decisions.find(({ req }) => req.decisionId === s.state.pendingDecision?.decisionId)!.req;
    if (remaining.kind !== "orderTriggers") throw new Error("remaining trigger order decision missing");
    expect(remaining.options?.triggerTimings).toEqual(["WhenDigivolving", "WhenDigivolving"]);
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: remaining.decisionId,
        response: { kind: "orderTriggers", order: [remaining.options!.triggerKeys![0]!] },
      }),
    ).toEqual({ ok: true });
    await turn;
    expect(s.perm("target").currentDP).toBe(5000);
  });

  it("cannot attack with the second copy's End of Your Turn effect while the first copy's attack is resolving (Q4346)", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT20-036", as: "first" },
            { card: "BT20-036", as: "second" },
            { card: "BT13-087", as: "firstPartner" },
            { card: "BT20-058", as: "secondPartner" },
          ],
          hand: [
            { card: "P-221", as: "firstChaosmon" },
            { card: "BT16-036", as: "secondChaosmon" },
          ],
          deck: ["BT1-010", "BT1-010", "BT1-010", "BT1-010"],
        },
        1: { security: ["BT1-010", "BT1-010", "BT1-010", "BT1-010", "BT1-010"], deck: ["BT1-010", "BT1-010"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true, preferInstanceIds: preferred },
    );
    preferred.push(s.perm("firstPartner").permanentId, s.perm("secondPartner").permanentId);
    s.state.memory = 3;
    const turn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await turn;
    const dnaResults = s.state.players[0]!.battleArea.filter((permanent) =>
      ["P-221", "BT16-036"].includes(permanent.topCard.cardId),
    );
    expect(dnaResults).toHaveLength(2);
    const attacks = s.events.filter((event) => event.kind === "attackDeclared");
    expect(attacks).toHaveLength(1);
    const [attack] = attacks;
    const attackerId = attack?.kind === "attackDeclared" ? attack.attackerPermanentId : undefined;
    const nonAttacker = dnaResults.find((permanent) => permanent.permanentId !== attackerId)!;
    expect(dnaResults.some((permanent) => permanent.permanentId === attackerId)).toBe(true);
    expect(nonAttacker.isSuspended).toBe(false);

    const eventIndex = (predicate: (event: (typeof s.events)[number]) => boolean) => s.events.findIndex(predicate);
    const attackIndex = eventIndex((event) => event.kind === "attackDeclared");
    const secondDnaIndex = eventIndex(
      (event) => event.kind === "cardPlayed" && event.permanentId === nonAttacker.permanentId,
    );
    const firstSecurityCheckIndex = eventIndex((event) => event.kind === "securityChecked");
    expect(attackIndex).toBeGreaterThanOrEqual(0);
    expect(secondDnaIndex).toBeGreaterThan(attackIndex);
    expect(firstSecurityCheckIndex).toBeGreaterThan(secondDnaIndex);
    expect(
      s.decisions.filter(
        ({ req }) =>
          req.kind === "optional" &&
          req.sourceCardId === "BT20-036" &&
          req.options?.effectTextPart === "Then, the DNA digivolved Digimon may attack.",
      ),
    ).toHaveLength(2);
  });
});
