import { beforeEach, describe, expect, it } from "vitest";
import { cite } from "./_kb.js";
import { observe } from "../testkit/observe.js";
import { advance } from "../testkit/advance.js";
import { assertNoLoudGap, setupEngine, settle } from "../testkit/harness.js";
import "../../cards/index.js";

const NEUTRAL = "BT1-009";

const consumers = [
  { card: "BT26-032", base: "BT25-059", cost: 2, copied: [], security: 1, deck: 5, trash: 0 },
  { card: "BT26-080", base: "BT25-077", cost: 2, copied: [], security: 1, deck: 5, trash: 0 },
  { card: "BT26-060", base: "BT26-016", cost: 5, copied: ["Piercing", "Engage"], security: 1, deck: 5, trash: 0 },
  { card: "BT26-103", base: "BT24-101", cost: 5, copied: [], security: 3, deck: 1, trash: 2 },
];

describe("Succession committed consumer evolution", () => {
  beforeEach(() => {
    cite(
      "comprehensive-0324",
      "16-47: persistent gain from the topmost specified digivolution card",
      "d09f994eb5ef5e46d70b28d7d019215d5dc5856d3ec1ffee10d6db6dfa3df717",
    );
    cite(
      "comprehensive-0172",
      "15-8-2: persistent effects follow their live conditions",
      "d4b49613685801d2adcd744aeb58471c0a393a33f9f697539d305a9d21e896c6",
    );
  });

  it.each(consumers)("$card publishes Succession after legal evolution over $base", async (consumer) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: consumer.base, as: "base" }],
          hand: [{ card: consumer.card, as: "evolution" }],
          deck: [NEUTRAL, NEUTRAL, NEUTRAL, "BT1-028", "BT1-028", "BT1-028"],
          security: [{ card: NEUTRAL, as: "security" }],
        },
        1: { deck: [NEUTRAL, NEUTRAL], security: [NEUTRAL] },
      },
      { autoDeclineOptional: true, autoSelectCards: true, autoChooseOption: true },
    );
    s.state.memory = 10;
    await s.ready();
    const baseId = s.inst("base").instanceId;
    const evolutionId = s.inst("evolution").instanceId;
    const permanentId = s.perm("base").permanentId;
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId,
        instanceId: evolutionId,
        useAlternateCost: true,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("base").topCard.instanceId === evolutionId);
    await settle();
    const host = s.perm("base");
    expect(host.permanentId).toBe(permanentId);
    expect(host.controllerSeat).toBe(0);
    expect(host.topCard.instanceId).toBe(evolutionId);
    expect(host.stack.map((card) => card.instanceId)).toEqual([baseId]);
    expect(host.keywords).toContain("Succession");
    expect(host.keywords).not.toContain("UseReq");
    for (const keyword of consumer.copied) expect(host.keywords).toContain(keyword);
    expect(host.currentDP).toBe(consumer.card === "BT26-032" || consumer.card === "BT26-080" ? 13000 : 16000);
    expect(host.isSuspended).toBe(false);
    expect(s.state.memory).toBe(10 - consumer.cost);
    expect(s.state.players[0]!.hand).toHaveLength(1);
    expect(s.state.players[0]!.deck).toHaveLength(consumer.deck);
    expect(s.state.players[0]!.security).toHaveLength(consumer.security);
    expect(s.state.players[0]!.trash).toHaveLength(consumer.trash);
    expect(s.state.players[1]!.battleArea).toHaveLength(0);
    expect(s.state.players[1]!.security).toHaveLength(consumer.card === "BT26-103" ? 0 : 1);
    expect(s.state.pendingDecision).toBeUndefined();
    assertNoLoudGap(s);
  });

  it.each([
    {
      card: "BT26-032",
      lower: "BT25-059",
      upper: "BT3-056",
      securityAttack: 0,
      piercing: false,
      engage: false,
    },
    {
      card: "BT26-080",
      lower: "BT25-077",
      upper: "BT26-080",
      securityAttack: 2,
      piercing: false,
      engage: false,
    },
    {
      card: "BT26-060",
      lower: "BT26-016",
      upper: "BT26-016",
      securityAttack: 1,
      piercing: false,
      engage: true,
    },
    {
      card: "BT26-103",
      lower: "BT24-101",
      upper: "BT26-033",
      securityAttack: 0,
      piercing: true,
      engage: true,
      engageAfter: false,
    },
  ])("publicly removes the current $upper provider and exposes the lower $lower source for $card", async (scenario) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            {
              card: scenario.card,
              as: "host",
              under: [
                { card: scenario.lower, as: "lowerProvider" },
                { card: scenario.upper, as: "upperProvider" },
                { card: NEUTRAL, as: "nonMatchingFiller" },
              ],
            },
          ],
        },
        1: { hand: [{ card: "BT24-022", as: "removal" }] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderCards: true },
    );
    s.state.turnSeat = 1;
    s.state.memory = 10;
    await s.ready();
    const lowerId = s.inst("lowerProvider").instanceId;
    const upperId = s.inst("upperProvider").instanceId;
    const fillerId = s.inst("nonMatchingFiller").instanceId;
    const removalId = s.inst("removal").instanceId;
    const hostId = s.perm("host").permanentId;

    expect(observe(s.engine).keywordAmount(s.perm("host"), "SecurityAttack")).toBe(scenario.securityAttack);
    expect(observe(s.engine).hasKeyword(s.perm("host"), "Piercing")).toBe(scenario.piercing);
    expect(observe(s.engine).hasKeyword(s.perm("host"), "Engage")).toBe(scenario.engage);

    expect(s.engine.applyIntent(1, { type: "playCard", instanceId: removalId })).toEqual({ ok: true });
    await settle(() => s.perm("host").stack.length === 1 && s.state.pendingDecision === undefined);

    expect(s.perm("host").permanentId).toBe(hostId);
    expect(s.perm("host").stack.map((card) => card.instanceId)).toEqual([lowerId]);
    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).toEqual(
      expect.arrayContaining([upperId, fillerId]),
    );
    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).not.toContain(lowerId);
    expect(s.state.players[1]!.hand.map((card) => card.instanceId)).not.toContain(removalId);
    expect(s.state.memory).toBe(4);
    expect(s.events.some((event) => event.kind === "effectResolved" && event.sourceCardId === "BT24-022")).toBe(true);
    expect(observe(s.engine).keywordAmount(s.perm("host"), "SecurityAttack")).toBe(
      scenario.card === "BT26-080" ? 1 : scenario.securityAttack,
    );
    expect(observe(s.engine).hasKeyword(s.perm("host"), "Piercing")).toBe(scenario.piercing);
    expect(observe(s.engine).hasKeyword(s.perm("host"), "Engage")).toBe(
      "engageAfter" in scenario ? scenario.engageAfter : scenario.engage,
    );
    assertNoLoudGap(s);
  });

  it("publicly removes BT3-056, then the exposed BT25-059 reaction fires on the next natural turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            {
              card: "BT26-032",
              as: "host",
              under: [
                { card: "BT25-059", as: "lowerProvider" },
                { card: "BT3-056", as: "upperProvider" },
                { card: NEUTRAL, as: "nonMatchingFiller" },
              ],
            },
          ],
          deck: [NEUTRAL, NEUTRAL, "BT1-010", "BT1-010", "BT1-010"],
          security: [NEUTRAL],
        },
        1: {
          hand: [{ card: "BT24-022", as: "removal" }],
          battleArea: [{ card: "BT1-082", as: "reactionTarget" }],
          deck: [NEUTRAL, NEUTRAL, NEUTRAL, "BT1-010", "BT1-010", "BT1-010"],
          security: [NEUTRAL],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderCards: true },
    );
    s.state.turnSeat = 1;
    s.state.memory = 10;
    await s.ready();
    const opponentTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(1);
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("reactionTarget").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => !observe(s.engine).isAttacking());
    expect(s.perm("reactionTarget").currentDP).toBe(11000);
    expect(s.engine.applyIntent(1, { type: "playCard", instanceId: s.inst("removal").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.perm("host").stack.length === 1 && s.state.pendingDecision === undefined);
    advance(s.engine).endMainPhaseIfOpen(1);
    await opponentTurn;
    s.state.turnSeat = 0;
    s.state.memory = -s.state.memory;
    const playerTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(s.perm("host").stack.map((card) => card.instanceId)).toEqual([s.inst("lowerProvider").instanceId]);
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("host").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => !observe(s.engine).isAttacking());
    expect(s.perm("reactionTarget").currentDP).toBe(5000);
    advance(s.engine).endMainPhaseIfOpen(0);
    await playerTurn;
    expect(s.state.pendingDecision).toBeUndefined();
    assertNoLoudGap(s);
  });

  it("publicly loses a live copied redirector when its granted host returns to hand", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT26-032", as: "host", suspended: true, under: [{ card: "BT3-056", as: "source" }] },
            { card: "BT1-077", as: "evolutionBase", suspended: true },
          ],
          hand: [{ card: "BT2-050", as: "evolution" }],
          deck: ["BT1-010", "BT1-010", "BT1-010", "BT1-011", "BT1-011", "BT1-011"],
          security: [NEUTRAL],
        },
        1: {
          hand: [{ card: "ST2-16", as: "returnOption" }],
          battleArea: [
            { card: "BT1-027", as: "blueSource" },
            { card: NEUTRAL, as: "opponentPayment" },
          ],
          deck: ["BT1-013", "BT1-013", "BT1-013"],
          security: [NEUTRAL],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderCards: true, preferInstanceIds: preferred },
    );
    s.state.turnSeat = 1;
    s.state.memory = 10;
    await s.ready();
    const hostId = s.inst("host").instanceId;
    const sourceId = s.inst("source").instanceId;
    preferred.push(s.perm("host").permanentId);
    const opponentTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(1);
    expect(s.engine.applyIntent(1, { type: "playCard", instanceId: s.inst("returnOption").instanceId })).toEqual({
      ok: true,
    });
    await settle(
      () =>
        s.state.players[0]!.hand.some((card) => card.instanceId === hostId) &&
        s.state.players[0]!.trash.some((card) => card.instanceId === sourceId) &&
        s.state.players[0]!.battleArea.some(
          (permanent) => permanent.topCard.instanceId === s.inst("evolutionBase").instanceId,
        ),
    );
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(hostId);
    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).toContain(sourceId);
    expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard.instanceId)).toEqual([
      s.inst("evolutionBase").instanceId,
    ]);
    expect(s.state.pendingDecision).toBeUndefined();
    advance(s.engine).endMainPhaseIfOpen(1);
    await opponentTurn;
    s.state.turnSeat = 0;
    s.state.memory = -s.state.memory;
    const nextTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("evolutionBase").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => !observe(s.engine).isAttacking());
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("evolutionBase").permanentId,
        instanceId: s.inst("evolution").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("evolutionBase").topCard.instanceId === s.inst("evolution").instanceId);
    expect(s.perm("opponentPayment").isSuspended).toBe(false);
    expect(s.state.memory).toBe(-2);
    advance(s.engine).endMainPhaseIfOpen(0);
    await nextTurn;
    assertNoLoudGap(s);
  });

  it.each([true, false])("public Chronomon attack resolves the gained effect, acceptance %s", async (accept) => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT26-060", as: "host", under: [{ card: "BT26-016", as: "source" }] }],
          deck: [NEUTRAL, NEUTRAL],
          security: [NEUTRAL],
        },
        1: {
          battleArea: [
            { card: NEUTRAL, as: "effectTarget" },
            { card: "BT6-063", as: "battleTarget", suspended: true },
          ],
          deck: [NEUTRAL, NEUTRAL],
          security: [
            { card: "BT1-054", as: "firstSecurity" },
            { card: "BT1-054", as: "secondSecurity" },
          ],
        },
      },
      {
        autoAcceptOptional: accept,
        autoDeclineOptional: !accept,
        autoSelectCards: true,
        autoChooseOption: true,
        preferInstanceIds: preferred,
      },
    );
    s.state.memory = 10;
    await s.ready();
    const effectId = s.inst("effectTarget").instanceId;
    const battleId = s.inst("battleTarget").instanceId;
    const securityIds = [s.inst("firstSecurity").instanceId, s.inst("secondSecurity").instanceId];
    const hostId = s.inst("host").instanceId;
    const sourceId = s.inst("source").instanceId;
    preferred.push(effectId);
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("host").permanentId,
        target: { kind: "permanent", permanentId: s.perm("battleTarget").permanentId },
      }),
    ).toEqual({ ok: true });
    await settle(() => !observe(s.engine).isAttacking());
    await settle();
    expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard.instanceId)).toEqual([hostId]);
    expect(s.perm("host").stack.map((card) => card.instanceId)).toEqual([sourceId]);
    expect(s.perm("host").currentDP).toBe(16000);
    expect(s.perm("host").isSuspended).toBe(true);
    expect(s.perm("host").controllerSeat).toBe(0);
    expect(s.state.players[1]!.battleArea.map((permanent) => permanent.topCard.instanceId)).toEqual(
      accept ? [] : [effectId],
    );
    expect([...s.state.players[1]!.trash].map((card) => card.instanceId).sort()).toEqual(
      (accept ? [effectId, battleId, ...securityIds] : [battleId, ...securityIds]).sort(),
    );
    expect(s.state.players[1]!.security).toHaveLength(0);
    expect(observe(s.engine).isAttacking()).toBe(false);
    expect(s.state.players[0]!.trash).toHaveLength(0);
    expect(s.state.players[0]!.hand).toHaveLength(0);
    expect(s.state.players[0]!.deck).toHaveLength(2);
    expect(s.state.players[0]!.security).toHaveLength(1);
    expect(s.state.memory).toBe(10);
    expect(s.state.pendingDecision).toBeUndefined();
    assertNoLoudGap(s);
  });

  it.each(["copied", "printed", "absent", "refused", "blockedCopied", "blockedPrinted"] as const)(
    "public Digisorption payment with %s redirect",
    async (mode) => {
      cite(
        "comprehensive-0228",
        "16-10: optional suspension pays the immediate evolution discount",
        "fb3cf997ad710f41a2b3f9edefce642154150d56585e230a2021af4e286b2f0d",
      );
      const options = {
        autoDeclineOptional: true,
        autoAcceptOptional: false,
        autoSelectCards: true,
        autoChooseOption: true,
      };
      const s = setupEngine(
        {
          0: {
            battleArea: [
              { card: mode === "absent" ? NEUTRAL : "BT3-056", as: "redirector", suspended: true },
              { card: "BT1-077", as: "base", suspended: true },
            ],
            hand: [
              { card: "BT26-032", as: "succession" },
              { card: "BT3-056", as: "evolution" },
            ],
            deck: [NEUTRAL, "BT1-028", "BT1-028"],
            security: [NEUTRAL],
          },
          1: {
            battleArea: [{ card: mode.startsWith("blocked") ? "BT19-101" : NEUTRAL, as: "payment", dp: 8000 }],
            deck: [NEUTRAL],
            security: ["BT1-028"],
          },
        },
        options,
      );
      s.state.memory = 10;
      await s.ready();
      const originalRedirectorId = s.inst("redirector").instanceId;
      const baseId = s.inst("base").instanceId;
      const evolutionId = s.inst("evolution").instanceId;
      const successionId = s.inst("succession").instanceId;
      const paymentId = s.inst("payment").instanceId;
      const copied = mode === "copied" || mode === "refused" || mode === "blockedCopied";
      const formationResult = copied
        ? s.engine.applyIntent(0, {
            type: "digivolve",
            permanentId: s.perm("redirector").permanentId,
            instanceId: successionId,
            useAlternateCost: true,
          })
        : undefined;
      expect(formationResult).toEqual(copied ? { ok: true } : undefined);
      if (copied) await settle(() => s.perm("redirector").topCard.instanceId === successionId);
      await settle();
      expect(s.state.memory).toBe(copied ? 8 : 10);
      expect(s.perm("redirector").stack.map((card) => card.instanceId)).toEqual(copied ? [originalRedirectorId] : []);
      options.autoDeclineOptional = mode === "refused";
      options.autoAcceptOptional = mode !== "refused";
      expect(
        s.engine.applyIntent(0, {
          type: "digivolve",
          permanentId: s.perm("base").permanentId,
          instanceId: evolutionId,
        }),
      ).toEqual({ ok: true });
      await settle(() => s.perm("base").topCard.instanceId === evolutionId);
      await settle();
      const paidRedirect = mode === "copied" || mode === "printed";
      expect(s.state.memory).toBe((copied ? 8 : 10) - (paidRedirect ? 2 : 5));
      expect(s.perm("payment").isSuspended).toBe(paidRedirect);
      // Copied Ceresmon's "all of your opponent's suspended Digimon get -5000 DP" also reaches a
      // Digimon suspended after it resolved (Comprehensive Rules 15-11-2-3-3).
      expect(s.perm("payment").currentDP).toBe(copied && paidRedirect ? 3000 : 8000);
      expect(s.perm("payment").topCard.instanceId).toBe(paymentId);
      expect(s.perm("payment").controllerSeat).toBe(1);
      expect(s.perm("base").stack.map((card) => card.instanceId)).toEqual([baseId]);
      expect(s.perm("base").currentDP).toBe(12000);
      expect(s.perm("base").isSuspended).toBe(true);
      expect(s.perm("redirector").isSuspended).toBe(true);
      expect(s.state.players[0]!.deck).toHaveLength(copied ? 1 : 2);
      expect(s.state.players[0]!.hand).toHaveLength(2);
      expect(s.state.players[0]!.security).toHaveLength(1);
      expect(s.state.players[0]!.trash).toHaveLength(0);
      expect(s.state.players[1]!.trash).toHaveLength(0);
      expect(s.state.pendingDecision).toBeUndefined();
      assertNoLoudGap(s);
    },
  );

  it.each([true, false])("redirect is used only once after two public evolutions, copied %s", async (copied) => {
    const options = {
      autoDeclineOptional: true,
      autoAcceptOptional: false,
      autoSelectCards: true,
      autoChooseOption: true,
    };
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT3-056", as: "host", suspended: true },
            { card: "BT1-077", as: "firstBase", suspended: true },
            { card: "BT1-077", as: "secondBase", suspended: true },
          ],
          hand: [
            { card: "BT26-032", as: "succession" },
            { card: "BT2-050", as: "firstEvolution" },
            { card: "BT2-050", as: "secondEvolution" },
          ],
          deck: [NEUTRAL, NEUTRAL, NEUTRAL, "BT1-028"],
          security: ["BT1-028"],
        },
        1: {
          battleArea: [
            { card: NEUTRAL, as: "firstPayment", dp: 8000 },
            { card: NEUTRAL, as: "secondPayment", dp: 8000 },
          ],
          deck: [NEUTRAL],
          security: ["BT1-028"],
        },
      },
      options,
    );
    s.state.memory = 10;
    await s.ready();
    const hostSourceId = s.inst("host").instanceId;
    const baseIds = [s.inst("firstBase").instanceId, s.inst("secondBase").instanceId];
    const formationResult = copied
      ? s.engine.applyIntent(0, {
          type: "digivolve",
          permanentId: s.perm("host").permanentId,
          instanceId: s.inst("succession").instanceId,
          useAlternateCost: true,
        })
      : undefined;
    expect(formationResult).toEqual(copied ? { ok: true } : undefined);
    if (copied) await settle(() => s.perm("host").topCard.cardId === "BT26-032");
    await settle();
    options.autoDeclineOptional = false;
    options.autoAcceptOptional = true;
    for (const [index, label] of ["first", "second"].entries()) {
      const evolutionId = s.inst(`${label}Evolution`).instanceId;
      expect(
        s.engine.applyIntent(0, {
          type: "digivolve",
          permanentId: s.perm(`${label}Base`).permanentId,
          instanceId: evolutionId,
        }),
      ).toEqual({ ok: true });
      await settle(() => s.perm(`${label}Base`).topCard.instanceId === evolutionId);
      await settle();
      expect(s.perm(`${label}Base`).stack.map((card) => card.instanceId)).toEqual([baseIds[index]]);
    }
    expect(s.state.memory).toBe(copied ? 1 : 3);
    expect(s.perm("firstPayment").isSuspended).toBe(true);
    expect(s.perm("secondPayment").isSuspended).toBe(false);
    expect(s.perm("host").topCard.instanceId).toBe(copied ? s.inst("succession").instanceId : hostSourceId);
    expect(s.perm("host").stack.map((card) => card.instanceId)).toEqual(copied ? [hostSourceId] : []);
    expect(s.state.players[0]!.deck).toHaveLength(copied ? 1 : 2);
    expect(s.state.players[0]!.hand).toHaveLength(3);
    expect(s.state.players[0]!.trash).toHaveLength(0);
    expect(s.state.players[1]!.trash).toHaveLength(0);
    expect(s.state.pendingDecision).toBeUndefined();
    assertNoLoudGap(s);
  });

  it("uses two independent copied Digisorption redirectors for two public payments", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT26-032", as: "firstRedirector", suspended: true, under: [{ card: "BT3-056" }] },
            { card: "BT26-032", as: "secondRedirector", suspended: true, under: [{ card: "BT3-056" }] },
            { card: "BT1-077", as: "firstBase", suspended: true },
            { card: "BT1-077", as: "secondBase", suspended: true },
            { card: NEUTRAL, as: "ownPayment" },
          ],
          hand: [
            { card: "BT2-050", as: "firstEvolution" },
            { card: "BT2-050", as: "secondEvolution" },
          ],
          deck: ["BT1-010", "BT1-010", "BT1-010", "BT1-011", "BT1-011", "BT1-011"],
          security: [NEUTRAL],
        },
        1: {
          battleArea: [
            { card: NEUTRAL, as: "firstOpponentPayment" },
            { card: "BT1-010", as: "secondOpponentPayment" },
          ],
          deck: [NEUTRAL, NEUTRAL],
          security: [NEUTRAL],
        },
      },
      { autoDeclineOptional: false, autoAcceptOptional: true, autoSelectCards: true, preferInstanceIds: preferred },
    );
    s.state.memory = 10;
    await s.ready();
    preferred.push(s.inst("firstOpponentPayment").instanceId);
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("firstBase").permanentId,
        instanceId: s.inst("firstEvolution").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("firstBase").topCard.instanceId === s.inst("firstEvolution").instanceId);
    preferred.splice(0, preferred.length, s.inst("secondOpponentPayment").instanceId);
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("secondBase").permanentId,
        instanceId: s.inst("secondEvolution").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("secondBase").topCard.instanceId === s.inst("secondEvolution").instanceId);
    expect(s.perm("firstOpponentPayment").isSuspended).toBe(true);
    expect(s.perm("secondOpponentPayment").isSuspended).toBe(true);
    expect(s.perm("ownPayment").isSuspended).toBe(false);
    expect(s.state.memory).toBe(6);
    expect(s.state.pendingDecision).toBeUndefined();
    assertNoLoudGap(s);
  });

  it("resets a copied BT3-056 redirector across a real next turn", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT26-032", as: "host", suspended: true, under: [{ card: "BT3-056", as: "source" }] },
            { card: "BT1-077", as: "firstBase", suspended: true },
            { card: "BT1-077", as: "secondBase", suspended: true },
          ],
          hand: [
            { card: "BT2-050", as: "firstEvolution" },
            { card: "BT2-050", as: "secondEvolution" },
          ],
          deck: ["BT1-010", "BT1-010", "BT1-010", "BT1-011", "BT1-011", "BT1-011"],
          security: [NEUTRAL],
        },
        1: {
          battleArea: [
            { card: NEUTRAL, as: "firstOpponentPayment" },
            { card: "BT1-010", as: "secondOpponentPayment" },
          ],
          deck: ["BT1-013", "BT1-013", "BT1-013"],
          security: [NEUTRAL],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, preferInstanceIds: preferred },
    );
    s.state.memory = 10;
    await s.ready();
    preferred.push(s.inst("firstOpponentPayment").instanceId);
    const firstTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("firstBase").permanentId,
        instanceId: s.inst("firstEvolution").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("firstBase").topCard.instanceId === s.inst("firstEvolution").instanceId);
    expect(s.perm("firstOpponentPayment").isSuspended).toBe(true);
    expect(s.state.memory).toBe(8);
    advance(s.engine).endMainPhaseIfOpen(0);
    await firstTurn;
    s.state.turnSeat = 1;
    s.state.memory = -s.state.memory;
    await advance(s.engine).runTurn(1);
    s.state.turnSeat = 0;
    s.state.memory = -s.state.memory;
    preferred.splice(0, preferred.length, s.inst("secondOpponentPayment").instanceId);
    const secondTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("secondBase").permanentId,
        instanceId: s.inst("secondEvolution").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("secondBase").topCard.instanceId === s.inst("secondEvolution").instanceId);
    expect(s.perm("secondOpponentPayment").isSuspended).toBe(true);
    expect(s.state.memory).toBe(1);
    advance(s.engine).endMainPhaseIfOpen(0);
    await secondTurn;
    assertNoLoudGap(s);
  });

  it.each([false, true])("supplemental failed suspension preserves redirect usage, copied %s", async (copied) => {
    const options = {
      autoDeclineOptional: true,
      autoAcceptOptional: false,
      autoSelectCards: true,
      autoChooseOption: true,
    };
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT3-056", as: "host", suspended: true },
            { card: "BT1-077", as: "firstBase", suspended: true },
            { card: "BT1-077", as: "secondBase", suspended: true },
          ],
          hand: [
            { card: "BT26-032", as: "succession" },
            { card: "BT2-050", as: "firstEvolution" },
            { card: "BT2-050", as: "secondEvolution" },
          ],
          deck: [NEUTRAL, NEUTRAL, NEUTRAL, "BT1-028"],
          security: ["BT1-028"],
        },
        1: { battleArea: [{ card: NEUTRAL, as: "payment", dp: 8000 }], deck: [NEUTRAL], security: ["BT1-028"] },
      },
      options,
    );
    s.state.memory = 10;
    await s.ready();
    const formation = copied
      ? s.engine.applyIntent(0, {
          type: "digivolve",
          permanentId: s.perm("host").permanentId,
          instanceId: s.inst("succession").instanceId,
          useAlternateCost: true,
        })
      : undefined;
    expect(formation).toEqual(copied ? { ok: true } : undefined);
    if (copied) await settle(() => s.perm("host").topCard.cardId === "BT26-032");
    await settle();
    options.autoDeclineOptional = false;
    options.autoAcceptOptional = true;
    // The fault is injected at the existing primitive seam, not attributed to a real card.
    const restore = advance(s.engine).failNextSuspension();
    try {
      expect(
        s.engine.applyIntent(0, {
          type: "digivolve",
          permanentId: s.perm("firstBase").permanentId,
          instanceId: s.inst("firstEvolution").instanceId,
        }),
      ).toEqual({ ok: true });
      await settle(() => s.perm("firstBase").topCard.cardId === "BT2-050");
      await settle();
      expect(s.state.memory).toBe(copied ? 3 : 5);
      expect(s.perm("payment").isSuspended).toBe(false);
    } finally {
      restore();
    }
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("secondBase").permanentId,
        instanceId: s.inst("secondEvolution").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("secondBase").topCard.cardId === "BT2-050");
    await settle();
    expect(s.state.memory).toBe(copied ? 1 : 3);
    expect(s.perm("payment").isSuspended).toBe(true);
    expect(s.state.players[0]!.trash).toHaveLength(0);
    expect(s.state.players[1]!.trash).toHaveLength(0);
    expect(s.state.pendingDecision).toBeUndefined();
    assertNoLoudGap(s);
  });

  it.each([false, true])("public paid suspension resolves Ceresmon's reaction, copied %s", async (copied) => {
    const preferred: string[] = [];
    const options = {
      autoDeclineOptional: true,
      autoAcceptOptional: false,
      autoSelectCards: true,
      autoChooseOption: true,
      preferInstanceIds: preferred,
    };
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT3-056", as: "host", suspended: true },
            { card: "BT1-077", as: "base", suspended: true },
            { card: "BT25-059", as: "watcher" },
          ],
          hand: [
            { card: "BT26-032", as: "succession" },
            { card: "BT2-050", as: "evolution" },
          ],
          deck: [NEUTRAL, "BT1-028", "BT1-028"],
          security: [NEUTRAL],
        },
        1: {
          battleArea: [
            { card: NEUTRAL, as: "payment", dp: 8000 },
            { card: "BT6-063", as: "reactionTarget", suspended: true },
          ],
          deck: [NEUTRAL],
          security: ["BT1-028"],
        },
      },
      options,
    );
    s.state.memory = 10;
    await s.ready();
    const reactionId = s.inst("reactionTarget").instanceId;
    const paymentId = s.inst("payment").instanceId;
    preferred.push(reactionId);
    const formation = copied
      ? s.engine.applyIntent(0, {
          type: "digivolve",
          permanentId: s.perm("host").permanentId,
          instanceId: s.inst("succession").instanceId,
          useAlternateCost: true,
        })
      : undefined;
    expect(formation).toEqual(copied ? { ok: true } : undefined);
    if (copied) await settle(() => s.perm("host").topCard.cardId === "BT26-032");
    await settle();
    options.autoDeclineOptional = false;
    options.autoAcceptOptional = true;
    options.autoSelectCards = false;
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("base").permanentId,
        instanceId: s.inst("evolution").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "chooseTargets");
    const paymentDecision = s.state.pendingDecision!;
    const paymentCandidates = s.decisions.at(-1)!.req.options?.candidateInstanceIds;
    expect(paymentCandidates).toContain(paymentId);
    expect(paymentCandidates).not.toContain(reactionId);
    options.autoSelectCards = true;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: paymentDecision.decisionId,
        response: { kind: "chooseTargets", instanceIds: [paymentId] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("base").topCard.cardId === "BT2-050");
    await settle();
    expect(s.state.memory).toBe(copied ? 6 : 8);
    expect(s.perm("payment").isSuspended).toBe(true);
    expect(s.state.players[1]!.battleArea.map((permanent) => permanent.topCard.instanceId)).toEqual([paymentId]);
    expect(s.state.players[1]!.trash.map((card) => card.instanceId)).toEqual([reactionId]);
    expect(s.perm("watcher").isSuspended).toBe(false);
    expect(s.state.players[0]!.trash).toHaveLength(0);
    expect(s.state.pendingDecision).toBeUndefined();
    assertNoLoudGap(s);
  });

  it.each([
    { lender: "BT26-080", deleted: ["firstTarget", "secondTarget"], remaining: ["survivor"], security: 1 },
    { lender: "BT25-077", deleted: ["firstTarget"], remaining: ["secondTarget", "survivor"], security: 2 },
  ])("public Bagramon placement copies $lender without copying Succession again", async (scenario) => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT6-063", as: "firstTarget" },
            { card: "BT6-063", as: "secondTarget" },
            { card: "BT6-063", as: "survivor" },
          ],
          hand: [{ card: "BT11-088", as: "bagramon" }],
          deck: ["BT1-028", "BT1-028"],
          security: [NEUTRAL, NEUTRAL, NEUTRAL, NEUTRAL],
        },
        1: {
          battleArea: [
            { card: "BT26-080", as: "host" },
            { card: scenario.lender, as: "lender" },
          ],
          deck: [NEUTRAL, NEUTRAL],
          security: ["BT1-028", "BT1-028", "BT1-028"],
        },
      },
      { autoDeclineOptional: true, autoSelectCards: true, autoChooseOption: true, preferInstanceIds: preferred },
    );
    s.state.memory = 10;
    await s.ready();
    const hostId = s.inst("host").instanceId;
    const lenderId = s.inst("lender").instanceId;
    const bagramonId = s.inst("bagramon").instanceId;
    const targetIds = scenario.deleted.map((alias) => s.inst(alias).instanceId);
    const remainingIds = scenario.remaining.map((alias) => s.inst(alias).instanceId);
    const ownTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    // Real attacks leave three neutral opponents suspended for Bacchusmon's orientation filter.
    for (const alias of ["firstTarget", "secondTarget", "survivor"]) {
      expect(
        s.engine.applyIntent(0, {
          type: "attack",
          attackerPermanentId: s.perm(alias).permanentId,
          target: { kind: "player" },
        }),
      ).toEqual({ ok: true });
      await settle(() => !observe(s.engine).isAttacking());
      await settle();
    }
    expect(s.state.players[1]!.security).toHaveLength(0);
    preferred.push(lenderId);
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: bagramonId })).toEqual({ ok: true });
    await ownTurn;
    expect(s.state.players[1]!.battleArea.map((permanent) => permanent.topCard.instanceId)).toEqual([hostId]);
    expect(s.perm("host").stack.map((card) => card.instanceId)).toEqual([lenderId]);
    expect(s.state.memory).toBe(-4);
    expect(s.events.filter((event) => event.kind === "turnEnded")).toMatchObject([{ endingSeat: 0, nextSeat: 1 }]);
    // runOneTurn's caller owns seat/memory handoff; the turns and placement use production paths.
    s.state.turnSeat = 1;
    s.state.memory = -s.state.memory;
    const copiedTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(1);
    preferred.splice(0, preferred.length, ...targetIds);
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("host").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => !observe(s.engine).isAttacking());
    await settle();
    expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard.instanceId)).toEqual([
      ...remainingIds,
      bagramonId,
    ]);
    expect(s.state.players[0]!.security).toHaveLength(scenario.security);
    expect(
      s.state.players[0]!.trash.filter((card) => card.cardId === "BT6-063")
        .map((card) => card.instanceId)
        .sort(),
    ).toEqual(targetIds.sort());
    expect(s.perm("host").topCard.instanceId).toBe(hostId);
    expect(s.perm("host").stack.map((card) => card.instanceId)).toEqual([lenderId]);
    expect(s.perm("host").currentDP).toBe(13000);
    expect(s.perm("host").isSuspended).toBe(true);
    expect(s.perm("host").controllerSeat).toBe(1);
    expect(s.state.memory).toBe(4);
    await advance(s.engine).waitForMainPhase(1);
    advance(s.engine).endMainPhaseIfOpen(1);
    await copiedTurn;
    expect(s.state.pendingDecision).toBeUndefined();
    assertNoLoudGap(s);
  });

  it.each(["BT26-080", "BT22-010", NEUTRAL])(
    "public Giromon placement hides $0 from Succession",
    async (hiddenCard) => {
      cite(
        "comprehensive-0293",
        "4-7-9/10: a face-down stacked card has no referenceable card information",
        "1220b7f0fc0cb6ccc76d4ad371d1f788922a265df857413971108e64da24bc0f",
      );
      const preferred: string[] = [];
      const options = {
        autoDeclineOptional: false,
        autoAcceptOptional: false,
        autoSelectCards: true,
        autoChooseOption: true,
        preferInstanceIds: preferred,
      };
      const s = setupEngine(
        {
          0: {
            battleArea: [{ card: "BT3-067", as: "base" }],
            hand: [
              { card: "BT26-055", as: "giromon" },
              { card: hiddenCard, as: "hidden" },
              { card: "BT26-080", as: "evolution" },
            ],
            deck: ["BT1-028", "BT1-028", "BT1-028"],
            security: [NEUTRAL],
          },
          1: {
            battleArea: [
              { card: NEUTRAL, as: "deleted", suspended: true },
              { card: NEUTRAL, as: "survivor", suspended: true },
            ],
            deck: [NEUTRAL],
            security: [
              { card: "BT1-028", as: "firstSecurity" },
              { card: "BT1-028", as: "secondSecurity" },
              { card: "BT1-028", as: "remainingSecurity" },
            ],
          },
        },
        options,
      );
      s.state.memory = 10;
      await s.ready();
      const baseId = s.inst("base").instanceId;
      const giromonId = s.inst("giromon").instanceId;
      const hiddenId = s.inst("hidden").instanceId;
      const evolutionId = s.inst("evolution").instanceId;
      const deletedId = s.inst("deleted").instanceId;
      const survivorId = s.inst("survivor").instanceId;
      preferred.push(hiddenId);
      const placementEvents = await observe(s.engine).captureSubTriggers(async () => {
        expect(
          s.engine.applyIntent(0, {
            type: "digivolve",
            permanentId: s.perm("base").permanentId,
            instanceId: giromonId,
          }),
        ).toEqual({ ok: true });
        for (const accept of [true, false]) {
          await settle(() => s.state.pendingDecision?.kind === (accept ? "selectCards" : "optional"));
          const decision = s.state.pendingDecision!;
          expect(
            s.engine.applyIntent(0, {
              type: "respondDecision",
              decisionId: decision.decisionId,
              response: accept ? { kind: "selectCards", instanceIds: [hiddenId] } : { kind: "optional", accept },
            }),
          ).toEqual({ ok: true });
          await settle();
        }
      });
      expect(placementEvents.filter((entry) => entry.event === "onAddDigivolutionCards")).toEqual([
        {
          event: "onAddDigivolutionCards",
          payload: expect.objectContaining({
            subjectPermanentId: s.perm("base").permanentId,
            addedDigivolutionCardInstanceIds: [hiddenId],
            addedDigivolutionCardsPosition: "bottom",
            byEffectSeat: 0,
          }),
        },
      ]);
      expect(s.perm("base").topCard.instanceId).toBe(giromonId);
      expect(s.perm("base").stack.map((card) => card.instanceId)).toEqual([hiddenId, baseId]);
      expect(s.inst("hidden").faceUp).toBe(false);
      expect(s.state.memory).toBe(7);
      options.autoDeclineOptional = true;
      expect(
        s.engine.applyIntent(0, {
          type: "digivolve",
          permanentId: s.perm("base").permanentId,
          instanceId: evolutionId,
        }),
      ).toEqual({ ok: true });
      await settle(() => s.perm("base").topCard.instanceId === evolutionId);
      await settle();
      expect(s.state.memory).toBe(2);
      preferred.splice(0, preferred.length, deletedId);
      expect(
        s.engine.applyIntent(0, {
          type: "attack",
          attackerPermanentId: s.perm("base").permanentId,
          target: { kind: "player" },
        }),
      ).toEqual({ ok: true });
      await settle(() => !observe(s.engine).isAttacking());
      await settle();
      expect(s.state.players[1]!.battleArea.map((permanent) => permanent.topCard.instanceId)).toEqual([survivorId]);
      expect(s.state.players[1]!.security.map((card) => card.instanceId)).toEqual([
        s.inst("remainingSecurity").instanceId,
      ]);
      expect(s.state.players[1]!.trash.map((card) => card.instanceId).sort()).toEqual(
        [deletedId, s.inst("firstSecurity").instanceId, s.inst("secondSecurity").instanceId].sort(),
      );
      expect(s.perm("base").topCard.instanceId).toBe(evolutionId);
      expect(s.perm("base").stack.map((card) => card.instanceId)).toEqual([hiddenId, baseId, giromonId]);
      expect(s.inst("hidden").faceUp).toBe(false);
      expect(s.perm("base").currentDP).toBe(13000);
      expect(s.perm("base").isSuspended).toBe(true);
      expect(s.perm("base").controllerSeat).toBe(0);
      expect(s.state.memory).toBe(2);
      expect(s.state.players[0]!.hand).toHaveLength(2);
      expect(s.state.players[0]!.deck).toHaveLength(1);
      expect(s.state.players[0]!.security).toHaveLength(1);
      expect(s.state.players[0]!.trash).toHaveLength(0);
      expect(s.state.pendingDecision).toBeUndefined();
      assertNoLoudGap(s);
    },
  );
});
