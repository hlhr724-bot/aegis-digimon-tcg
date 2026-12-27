import { describe, expect, it } from "vitest";
import { irNode } from "../../engine/testkit/irNode.js";
import { Zone } from "@aegis/shared";
import { advance } from "../../engine/testkit/advance.js";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import { registeredCompiledCards } from "../../engine/effects/interpreter/compiledCards.js";
import "../index.js";

describe("EX12-002 Mococomon", () => {
  it("publicly digivolves its host into an SW card for two less memory when another SW Digimon is played", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX12-012", as: "host", under: ["EX12-006", "EX12-002"] }],
          hand: [
            { card: "EX12-006", as: "played" },
            { card: "EX12-045", as: "target" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true },
    );
    await s.ready();
    s.state.memory = 10;
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("played").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.perm("host").topCard?.cardId === "EX12-045");

    const host = s.perm("host");
    expect(host.topCard?.cardId).toBe("EX12-045");
    expect(host.stack.map((card) => card.cardId)).toContain("EX12-002");
    expect(
      s.state.players[0]!.battleArea.some((permanent) => permanent.topCard?.instanceId === s.inst("played").instanceId),
    ).toBe(true);
    expect(s.state.memory).toBe(6);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(s.state.players[0]!.hand.some((card) => card.cardId === "EX12-045")).toBe(false);
  });

  it("Discord 1556798361435373630: keeps its once-per-turn budget after public plays and host digivolution", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX12-006", as: "host", under: ["EX12-002"] }],
          hand: [
            { card: "EX12-006", as: "play1" },
            { card: "EX12-006", as: "play2" },
            { card: "EX12-012", as: "first" },
            { card: "EX12-045", as: "second" },
          ],
          deck: ["BT1-009", "BT1-009", "BT1-009"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true, declinePrompts: ["Apemon"] },
    );
    s.state.memory = 10;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("play1").instanceId })).toEqual({ ok: true });
    await settle(() => s.perm("host").topCard.cardId === "EX12-012" && s.state.pendingDecision === undefined);
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("play2").instanceId })).toEqual({ ok: true });
    await settle();
    expect(s.perm("host").topCard.cardId).toBe("EX12-012");
    expect(s.state.players[0]!.hand.map((c) => c.instanceId)).toContain(s.inst("second").instanceId);
    expect(s.state.memory).toBe(4);
    expect(s.state.pendingDecision).toBeUndefined();
  });

  it("Discord 1556798361435373630: resolves the pending inherited effect only once across Cho-Hakkaimon's attack", async () => {
    const preferred: string[] = [];
    const options = {
      autoAcceptOptional: true,
      autoSelectCards: true,
      autoChooseOption: true,
      autoOrderTriggers: false,
      declineDigiXros: true,
      preferTriggerKeys: ["EX12-056"],
      preferInstanceIds: preferred,
    };
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX12-043", as: "host", under: ["EX12-002"] }],
          hand: [
            { card: "EX12-045", as: "played" },
            { card: "EX12-056", as: "cho" },
            { card: "EX12-034", as: "first" },
            { card: "EX12-034", as: "second" },
          ],
          deck: Array(12).fill("BT1-009"),
          security: ["BT1-009", "BT1-009", "BT1-009"],
        },
        1: {
          battleArea: [
            { card: "BT24-101", as: "jupiter" },
            { card: "BT24-101", as: "holyHost", under: ["BT26-029"] },
          ],
          security: Array(5).fill("BT1-009"),
        },
      },
      options,
    );
    preferred.push(s.inst("host").instanceId, s.inst("jupiter").instanceId, s.inst("cho").instanceId);
    s.state.memory = 10;
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        instanceId: s.inst("played").instanceId,
        permanentId: s.perm("host").permanentId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "orderTriggers");
    const req = s.decisions.at(-1)!.req;
    expect(req.options?.triggerCardIds).toEqual(["EX12-056", "EX12-002"]);
    const order = req.options!.triggerKeys!;
    preferred.unshift(s.inst("first").instanceId);
    options.autoOrderTriggers = true;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: req.decisionId,
        response: {
          kind: "orderTriggers",
          order,
          optionalAnswers: Object.fromEntries(order.map((key) => [key, true])),
        },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.events.some((e) => e.kind === "attackDeclared"));
    await advance(s.engine).finishAttack();
    await settle(
      () =>
        s.events.some((e) => e.kind === "effectResolved" && e.sourceCardId === "EX12-056") &&
        s.state.pendingDecision === undefined,
    );
    expect(s.perm("host").topCard.cardId).toBe("EX12-045");
    expect(s.state.players[0]!.hand.map((c) => c.instanceId)).toContain(s.inst("second").instanceId);
    expect(s.state.players[0]!.trash.map((c) => c.instanceId)).toContain(s.inst("first").instanceId);
    expect(s.events.filter((e) => e.kind === "effectResolved" && e.sourceCardId === "EX12-002")).toHaveLength(1);
    expect(s.state.pendingDecision).toBeUndefined();
  });

  it("does not react to a non-SW Digimon or an opponent's SW Digimon", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX12-006", as: "host", under: ["EX12-002"] },
            { card: "BT1-009", as: "nonSw" },
          ],
          hand: [{ card: "EX12-012", as: "target" }],
        },
        1: { battleArea: [{ card: "EX12-022", as: "opponentSw" }] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true },
    );
    await s.ready();

    await advance(s.engine).fireSubTrigger("whenPlayed", {
      subjectPermanentId: s.perm("nonSw").permanentId,
    });
    await advance(s.engine).fireSubTrigger("whenPlayed", {
      subjectPermanentId: s.perm("opponentSw").permanentId,
    });
    await settle();

    expect(s.perm("host").topCard?.cardId).toBe("EX12-006");
    expect(s.state.players[0]!.hand.some((card) => card.cardId === "EX12-012")).toBe(true);
  });

  it("does not trigger during the opponent's turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX12-006", as: "host", under: ["EX12-002"] },
            { card: "EX12-022", as: "played" },
          ],
          hand: [{ card: "EX12-012", as: "target" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true },
    );
    s.state.turnSeat = 1;
    await s.ready();

    await advance(s.engine).fireSubTrigger("whenPlayed", {
      subjectPermanentId: s.perm("played").permanentId,
    });
    await settle();

    expect(s.perm("host").topCard?.cardId).toBe("EX12-006");
    expect(s.state.players[0]!.hand.some((card) => card.cardId === "EX12-012")).toBe(true);
  });

  it("ignores an opponent's public SW Digimon play on that opponent's turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX12-006", as: "host", under: ["EX12-002"] }],
          hand: [{ card: "EX12-012", as: "target" }],
        },
        1: {
          hand: [{ card: "EX12-022", as: "opponentSw" }],
          deck: ["BT1-009", "BT1-010", "BT1-011"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true },
    );
    s.state.turnSeat = 1;
    s.state.memory = 3;
    await s.ready();

    expect(s.engine.applyIntent(1, { type: "playCard", instanceId: s.inst("opponentSw").instanceId })).toEqual({
      ok: true,
    });
    await settle(() =>
      s.state.players[1]!.battleArea.some(
        (permanent) => permanent.topCard?.instanceId === s.inst("opponentSw").instanceId,
      ),
    );
    expect(s.perm("host").topCard.cardId).toBe("EX12-006");
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("target").instanceId);
    expect(s.state.memory).toBe(0);
    expect(s.state.pendingDecision).toBeUndefined();
  });

  it("does not offer a legal Shambala card that lacks the SW trait", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX12-006", as: "host", under: ["EX12-002"] },
            { card: "EX12-022", as: "played" },
          ],
          hand: [{ card: "EX12-011", as: "nearMatch" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true },
    );
    await s.ready();

    await advance(s.engine).fireSubTrigger("whenPlayed", {
      subjectPermanentId: s.perm("played").permanentId,
    });
    await settle();

    expect(s.state.pendingDecision).toBeUndefined();
    expect(s.perm("host").topCard?.cardId).toBe("EX12-006");
    expect(s.state.players[0]!.hand.some((card) => card.cardId === "EX12-011")).toBe(true);
  });

  it("does not react when the played event names the inherited source itself", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX12-006", as: "host", under: ["EX12-002"] }],
          hand: [{ card: "EX12-012", as: "target" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true },
    );
    await s.ready();

    await advance(s.engine).fireSubTrigger("whenPlayed", {
      subjectPermanentId: s.perm("host").permanentId,
    });
    await settle();

    expect(s.perm("host").topCard?.cardId).toBe("EX12-006");
    expect(s.state.players[0]!.hand.some((card) => card.cardId === "EX12-012")).toBe(true);
  });

  it("does not trigger a second time in the same turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX12-006", as: "host", under: ["EX12-002"] },
            { card: "EX12-022", as: "played" },
          ],
          hand: [{ card: "EX12-012", as: "first" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true },
    );
    await s.ready();

    await advance(s.engine).fireSubTrigger("whenPlayed", {
      subjectPermanentId: s.perm("played").permanentId,
    });
    await settle(() => s.perm("host").topCard?.cardId === "EX12-012");
    s.give(0, Zone.Hand, "EX12-045");
    await advance(s.engine).fireSubTrigger("whenPlayed", {
      subjectPermanentId: s.perm("played").permanentId,
    });
    await settle();

    expect(s.perm("host").topCard?.cardId).toBe("EX12-012");
    expect(s.state.players[0]!.hand.some((card) => card.cardId === "EX12-045")).toBe(true);
  });

  it("may decline the digivolution, keeping the once-per-turn effect available for a later play", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX12-006", as: "host", under: ["EX12-002"] },
            { card: "EX12-022", as: "played" },
          ],
          hand: [{ card: "EX12-012", as: "target" }],
        },
      },
      { autoAcceptOptional: false, autoSelectCards: true },
    );
    await s.ready();

    const first = advance(s.engine).fireSubTrigger("whenPlayed", {
      subjectPermanentId: s.perm("played").permanentId,
    });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    const declined = s.state.pendingDecision!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: declined.decisionId,
        response: { kind: "selectCards", instanceIds: [] },
      }),
    ).toEqual({ ok: true });
    await first;

    // The inherited clause is wholly optional ("this Digimon may digivolve ..."), so
    // declining never activated it and its [Once Per Turn] use is still available for the
    // next play (CR 15-6-3, KB Q1818). Decline the re-offer as well.
    const second = advance(s.engine).fireSubTrigger("whenPlayed", {
      subjectPermanentId: s.perm("played").permanentId,
    });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    const declinedAgain = s.state.pendingDecision!;
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: declinedAgain.decisionId,
        response: { kind: "selectCards", instanceIds: [] },
      }),
    ).toEqual({ ok: true });
    await second;
    await settle();

    expect(s.state.pendingDecision).toBeUndefined();
    expect(s.perm("host").topCard?.cardId).toBe("EX12-006");
    expect(s.state.players[0]!.hand.some((card) => card.cardId === "EX12-012")).toBe(true);
  });

  it("resolves the newly derived When Digivolving effect before the pending On Play effect (Q6723)", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX12-006", as: "host", under: ["EX12-002"] }],
          hand: [
            { card: "EX12-022", as: "played" },
            { card: "EX12-012", as: "target" },
            { card: "EX12-025", as: "cost" },
          ],
          deck: ["EX12-006", "EX12-012", "EX12-022", "EX12-025", "EX12-039"],
        },
      },
      {
        autoAcceptOptional: true,
        autoSelectCards: true,
        autoChooseOption: true,
        autoOrderTriggers: false,
        preferInstanceIds: preferred,
      },
    );
    preferred.push(s.inst("target").instanceId);
    s.state.memory = 10;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("played").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.pendingDecision?.kind === "orderTriggers");
    const ordering = s.state.pendingDecision!;
    const request = s.decisions.find(({ req }) => req.decisionId === ordering.decisionId)!.req;
    const ids = request.options?.triggerCardIds ?? [];
    const keys = request.options?.triggerKeys ?? [];
    expect(ids).toEqual(expect.arrayContaining(["EX12-002", "EX12-022"]));
    const mococomonIndex = ids.indexOf("EX12-002");
    expect(mococomonIndex).toBeGreaterThanOrEqual(0);
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: ordering.decisionId,
        response: { kind: "orderTriggers", order: [keys[mococomonIndex]!] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.events.some((event) => event.kind === "effectResolved" && event.sourceCardId === "EX12-022"));

    const resolved = s.events
      .filter((event) => event.kind === "effectResolved")
      .map((event) => event.sourceCardId)
      .filter((cardId) => cardId === "EX12-002" || cardId === "EX12-012" || cardId === "EX12-022");
    expect(resolved).toEqual(["EX12-002", "EX12-012", "EX12-022"]);
  });

  it("encodes an optional once-per-turn SW digivolution with a two-memory reduction", () => {
    const effect = registeredCompiledCards.get("EX12-002")!.effects[0]!;
    expect(effect.trigger).toBe("YourTurn");
    expect(effect.frequency).toBe("OncePerTurn");
    expect(effect.isInherited).toBe(true);
    expect(effect.actions[0]).toMatchObject({
      kind: "SubTrigger",
      event: "whenPlayed",
      sourceFilter: {
        controller: "mine",
        excludeSelf: true,
        kind: ["Digimon"],
        nameOrTrait: [{ match: "trait", tokens: ["SW"] }],
      },
    });
    expect(irNode(effect.actions[0]!).actions[0]).toMatchObject({
      kind: "Digivolve",
      target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
      into: { kind: ["Digimon"], nameOrTrait: [{ match: "trait", tokens: ["SW"] }] },
      from: ["hand"],
      payCost: true,
      reduceCost: 2,
      optional: true,
    });
  });

  it("does not digivolve into an SW card whose digivolution requirements the host cannot meet", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "EX12-006", as: "host", under: ["EX12-002"] },
            { card: "EX12-022", as: "played" },
          ],
          hand: [{ card: "EX12-045", as: "tooHigh" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true },
    );
    await s.ready();

    await advance(s.engine).fireSubTrigger("whenPlayed", {
      subjectPermanentId: s.perm("played").permanentId,
    });
    await settle();

    expect(s.perm("host").topCard?.cardId).toBe("EX12-006");
    expect(s.state.players[0]!.hand.some((card) => card.cardId === "EX12-045")).toBe(true);
  });
});
