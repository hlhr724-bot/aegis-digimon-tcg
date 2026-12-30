import { observe } from "../../engine/testkit/observe.js";
import { describe, expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared";
import { validateCompetitiveDeck } from "../../tournaments/participants/deckLegality.js";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import { advance } from "../../engine/testkit/advance.js";
import { compiled } from "./BT11-061.js";
import "./BT11-070.js";
import "./BT11-111.js";
import "../ST5/ST5-15.js";

describe("BT11-061 Vemmon", () => {
  it("maps the catalog facts and both printed effects to IR", () => {
    expect(getCardDefinition("BT11-061")).toMatchObject({
      cardId: "BT11-061",
      colors: ["Black"],
      level: 3,
      playCost: 3,
      dp: 1000,
      maxCountInDeck: 50,
    });
    expect(compiled.effects).toMatchObject([
      {
        trigger: "Main",
        actions: [
          {
            kind: "RevealAdd",
            revealCount: 3,
            rest: "deckBottom",
            add: [
              { upTo: true, to: "hand" },
              { to: "placeUnder", underFilter: { isSelfRef: true } },
            ],
          },
        ],
      },
      { trigger: "YourTurn", isInherited: true, frequency: "OncePerTurn" },
    ]);
  });

  it("uses the printed 50-copy deckbuilding limit", () => {
    const legal = validateCompetitiveDeck({ mainDeck: Array(50).fill("BT11-061"), eggDeck: [] });
    const illegal = validateCompetitiveDeck({ mainDeck: [...Array(50).fill("BT11-061"), "BT11-061"], eggDeck: [] });
    expect(legal.violations.filter((v) => v.kind === "over_copy_limit")).toHaveLength(0);
    expect(illegal.violations).toContainEqual({ kind: "over_copy_limit", cardId: "BT11-061", copies: 51, allowed: 50 });
  });

  it("can place a revealed Vemmon even when no named search card is revealed", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT11-061", as: "vemmon" }],
          deck: ["BT11-061", "BT11-061", "BT11-061"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();
    const effect = observe(s.engine).activatableEffects(s.perm("vemmon"));
    expect(effect).toHaveLength(1);
    expect(
      s.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: s.perm("vemmon").topCard.instanceId,
        effectKey: effect[0]!.effectKey,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("vemmon").stack.length === 1);
    expect(s.perm("vemmon").stack[0]?.cardId).toBe("BT11-061");
  });

  it("requires the named card and still places a revealed Vemmon", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT11-061", as: "vemmon" }],
          deck: [{ card: "BT11-105", as: "fusionize" }, { card: "BT11-061", as: "revealedVemmon" }, "BT1-009"],
        },
      },
      { autoOrderCards: true },
    );
    await s.ready();
    const effect = observe(s.engine).activatableEffects(s.perm("vemmon"));
    expect(effect).toHaveLength(1);
    expect(
      s.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: s.perm("vemmon").topCard.instanceId,
        effectKey: effect[0]!.effectKey,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.decisions.some(({ req }) => req.kind === "selectCards"));
    const addSelection = s.decisions.filter(({ req }) => req.kind === "selectCards").at(-1);
    expect(addSelection?.req.options).toMatchObject({ min: 1, max: 1 });
    const respond = (instanceIds: string[]) =>
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: addSelection!.req.decisionId,
        response: { kind: "selectCards", instanceIds },
      });
    expect(respond([]).ok).toBe(false);
    expect(respond([s.inst("fusionize").instanceId])).toEqual({ ok: true });
    await settle(() => s.decisions.filter(({ req }) => req.kind === "selectCards").length >= 2);
    const placeSelection = s.decisions.filter(({ req }) => req.kind === "selectCards").at(-1);
    expect(placeSelection?.req.options).toMatchObject({ min: 1, max: 1 });
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: placeSelection!.req.decisionId,
        response: { kind: "selectCards", instanceIds: [s.inst("revealedVemmon").instanceId] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("vemmon").stack.length === 1 && s.state.pendingDecision === undefined);

    expect(s.state.players[0]!.hand[0]?.instanceId).toBe(s.inst("fusionize").instanceId);
    expect(s.perm("vemmon").stack[0]?.cardId).toBe("BT11-061");
  });

  it("reduces a matching inherited digivolution cost only once per turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            {
              card: "BT11-065",
              as: "host",
              under: [{ card: "BT11-061", as: "vemmon" }],
            },
          ],
          hand: [
            { card: "BT11-070", as: "destromon" },
            { card: "BT11-111", as: "galacticmon" },
            { card: "BT11-111", as: "nextGalacticmon" },
          ],
          deck: Array.from({ length: 8 }, () => "BT1-009"),
          security: Array.from({ length: 4 }, () => "BT1-009"),
        },
        1: {
          battleArea: [{ card: "BT2-052", as: "blackProvider" }],
          hand: [{ card: "ST5-15", as: "laserEye" }],
          deck: Array.from({ length: 5 }, () => "BT1-009"),
          security: Array.from({ length: 4 }, () => "BT1-009"),
        },
      },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    s.state.memory = 10;
    const inheritedSourceId = s.inst("vemmon").instanceId;
    const hostId = s.perm("host").permanentId;
    const destromonId = s.inst("destromon").instanceId;
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("host").permanentId,
        instanceId: s.inst("destromon").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("host").topCard.cardId === "BT11-070");
    expect(s.state.memory).toBe(6);

    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("host").permanentId,
        instanceId: s.inst("galacticmon").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("host").topCard.cardId === "BT11-111");
    expect(s.state.memory).toBe(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    s.state.turnSeat = 1;
    s.state.memory = 10;
    const opponentTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(1);
    expect(s.engine.applyIntent(1, { type: "playCard", instanceId: s.inst("laserEye").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.perm("host").topCard.instanceId === destromonId && s.state.pendingDecision === undefined);
    expect(s.state.memory).toBe(6);
    expect(s.perm("host").permanentId).toBe(hostId);
    expect(s.perm("host").stack.map((c) => c.instanceId)).toContain(inheritedSourceId);
    advance(s.engine).endMainPhaseIfOpen(1);
    await opponentTurn;
    s.state.turnSeat = 0;
    s.state.memory = 10;
    const nextTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: hostId,
        instanceId: s.inst("nextGalacticmon").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(
      () =>
        s.perm("host").topCard.instanceId === s.inst("nextGalacticmon").instanceId &&
        s.state.pendingDecision === undefined,
    );
    expect(s.state.memory).toBe(5);
    expect(s.perm("host").stack.map((c) => c.instanceId)).toContain(inheritedSourceId);
    advance(s.engine).endMainPhaseIfOpen(0);
    await nextTurn;
  });
});

describe("BT11-061 Vemmon — KB Q&A rulings", () => {
  it("places a revealed Vemmon under itself even when no named card is revealed (Q2093)", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT11-061", as: "vemmon" }],
          deck: [
            { card: "BT11-061", as: "revealedVemmon" },
            { card: "BT1-009", as: "fillerA" },
            { card: "BT1-010", as: "fillerB" },
            { card: "BT1-011", as: "unrevealed" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderCards: true },
    );
    await s.ready();
    const [effect] = observe(s.engine).activatableEffects(s.perm("vemmon"));

    expect(
      s.engine.applyIntent(0, {
        type: "activateEffect",
        sourceInstanceId: s.perm("vemmon").topCard.instanceId,
        effectKey: effect!.effectKey,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("vemmon").stack.length === 1 && s.state.pendingDecision === undefined);

    expect(s.perm("vemmon").isSuspended).toBe(true);
    expect(s.perm("vemmon").stack.map(({ instanceId }) => instanceId)).toEqual([s.inst("revealedVemmon").instanceId]);
    expect(s.state.players[0]!.hand).toHaveLength(0);
    const deckIds = s.state.players[0]!.deck.map(({ instanceId }) => instanceId);
    expect(deckIds[0]).toBe(s.inst("unrevealed").instanceId);
    expect(deckIds.slice(1)).toEqual(
      expect.arrayContaining([s.inst("fillerA").instanceId, s.inst("fillerB").instanceId]),
    );
  });

  it("allows up to 50 copies of its card number in a deck (Q2094)", () => {
    const overCopyLimit = (mainDeck: string[]) =>
      validateCompetitiveDeck({ mainDeck, eggDeck: [] }).violations.filter(({ kind }) => kind === "over_copy_limit");

    expect(overCopyLimit(Array(50).fill("BT11-061"))).toEqual([]);
    expect(overCopyLimit([...Array(50).fill("BT11-061"), "BT11-061"])).toContainEqual({
      kind: "over_copy_limit",
      cardId: "BT11-061",
      copies: 51,
      allowed: 50,
    });
    expect(overCopyLimit([...Array(45).fill("BT11-061"), ...Array(5).fill("BT11-070")])).toEqual([
      { kind: "over_copy_limit", cardId: "BT11-070", copies: 5, allowed: 4 },
    ]);
  });
});
