import { describe, expect, it } from "vitest";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import { observe } from "../../engine/testkit/observe.js";
import { compiled } from "./EX9-072.js";
import "../index.js";

describe("EX9-072", () => {
  it("Q4840 a real security search and shuffle hides File Island and removes its DP aura", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "EX9-007", as: "host", under: [{ card: "BT1-010", faceUp: false }] }],
          hand: [{ card: "BT1-087", as: "tamer" }],
          security: [
            { card: "EX9-072", as: "island", faceUp: true },
            { card: "BT1-048", faceUp: true },
            { card: "BT1-009", as: "selected" },
          ],
          deck: ["BT1-046"],
        },
      },
      { autoSelectCards: true, preferInstanceIds: preferred },
    );
    preferred.push(s.inst("selected").instanceId);
    const base = s.perm("host").currentDP;
    await s.ready();
    expect(s.perm("host").currentDP).toBe(base + 1000);
    s.state.memory = 5;
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("tamer").instanceId })).toEqual({ ok: true });
    await settle();
    expect(s.state.players[0]!.security.map(({ cardId }) => cardId).sort()).toEqual(["BT1-048", "EX9-072"]);
    expect(s.state.players[0]!.security.every(({ faceUp }) => faceUp === false)).toBe(true);
    expect(s.perm("host").currentDP).toBe(base);
    expect(s.state.players[0]!.hand.map(({ cardId }) => cardId)).toEqual(["BT1-009"]);
    expect(s.state.players[0]!.deck.map(({ cardId }) => cardId)).toEqual(["BT1-046"]);
    expect(s.state.memory).toBe(1);
    expect(s.state.pendingDecision).toBeUndefined();
  });
  it("loses its face-up security DP bonus after a real check and excludes face-up, non-DM and opposing sources", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "EX9-007", as: "attacker", under: [{ card: "BT1-009", faceUp: false }] }] },
        1: {
          security: [{ card: "EX9-072", faceUp: true }],
          battleArea: [
            {
              card: "EX9-007",
              as: "host",
              under: [
                { card: "BT1-048", faceUp: false },
                { card: "BT1-046", faceUp: false },
                { card: "EX9-001", faceUp: true },
              ],
            },
            { card: "BT1-009", as: "nonDM", under: [{ card: "BT1-048", faceUp: false }] },
          ],
        },
      },
      { autoDeclineOptional: true },
    );
    const base = s.perm("host").currentDP;
    const attackerBase = s.perm("attacker").currentDP;
    const nonDMBase = s.perm("nonDM").currentDP;
    await s.ready();
    expect(s.perm("host").currentDP).toBe(base + 2000);
    expect(s.perm("attacker").currentDP).toBe(attackerBase);
    expect(s.perm("nonDM").currentDP).toBe(nonDMBase);
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle();
    expect(observe(s.engine).isAttacking()).toBe(false);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(s.state.players[1]!.security).toHaveLength(0);
    expect(s.state.players[1]!.trash.map((card) => card.cardId)).toEqual(["EX9-072"]);
    expect(s.perm("host").currentDP).toBe(base);
    expect(s.perm("host").stack).toHaveLength(3);
  });
  it.each(["EX9-013", "BT1-009"])("does not play an ineligible Security candidate %s", async (candidate) => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "BT1-009", as: "attacker" }] },
        1: {
          security: [{ card: "EX9-072", faceUp: true }],
          hand: [candidate],
          trash: [candidate],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle();
    expect(observe(s.engine).isAttacking()).toBe(false);
    expect(s.state.pendingDecision).toBeUndefined();
    expect(s.state.players[1]!.battleArea).toHaveLength(0);
    expect(s.state.players[1]!.hand.map((card) => card.cardId)).toEqual([candidate]);
    expect(s.state.players[1]!.trash.map((card) => card.cardId)).toEqual([candidate, "EX9-072"]);
  });
  it("does not waive White requirements when an own security card is face up", async () => {
    const s = setupEngine({
      0: { hand: [{ card: "EX9-072", as: "source" }], security: [{ card: "BT1-009", faceUp: true }] },
    });
    s.state.memory = 5;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("source").instanceId }).ok).toBe(false);
    await settle();
    expect(s.state.memory).toBe(5);
    expect(s.state.players[0]!.hand.map((card) => card.cardId)).toEqual(["EX9-072"]);
    expect(s.state.players[0]!.security.map((card) => card.cardId)).toEqual(["BT1-009"]);
    expect(s.state.pendingDecision).toBeUndefined();
  });
  it.each([
    { from: "hand", candidate: "EX9-009", accept: true },
    { from: "trash", candidate: "EX9-009", accept: true },
    { from: "hand", candidate: "EX9-068", accept: true },
    { from: "hand", candidate: "EX9-009", accept: false },
  ])(
    "Q4839 real face-up security check: $candidate from $from, accept=$accept",
    async ({ from, candidate, accept }) => {
      const options = { autoDeclineOptional: false };
      const s = setupEngine(
        {
          0: { battleArea: [{ card: "BT1-009", as: "attacker" }] },
          1: {
            security: [{ card: "EX9-072", as: "island", faceUp: true }],
            hand: from === "hand" ? [{ card: candidate, as: "candidate" }] : [],
            trash: from === "trash" ? [{ card: candidate, as: "candidate" }] : [],
          },
        },
        options,
      );
      s.state.memory = 3;
      await s.ready();
      expect(
        s.engine.applyIntent(0, {
          type: "attack",
          attackerPermanentId: s.perm("attacker").permanentId,
          target: { kind: "player" },
        }),
      ).toEqual({ ok: true });
      await settle(() => s.state.pendingDecision?.kind === "selectCards");
      expect(s.state.pendingDecision?.kind).toBe("selectCards");
      const choice = s.state.pendingDecision!;
      options.autoDeclineOptional = true;
      expect(
        s.engine.applyIntent(1, {
          type: "respondDecision",
          decisionId: choice.decisionId,
          response: { kind: "selectCards", instanceIds: accept ? [s.inst("candidate").instanceId] : [] },
        }),
      ).toEqual({ ok: true });
      await settle();
      expect(s.state.pendingDecision).toBeUndefined();
      expect(observe(s.engine).isAttacking()).toBe(false);
      expect(s.state.memory).toBe(3);
      expect(s.state.players[1]!.security).toHaveLength(0);
      expect(s.state.players[1]!.battleArea.map((card) => card.topCard.cardId)).toEqual(accept ? [candidate] : []);
      expect(s.state.players[1]!.hand.map((card) => card.cardId)).toEqual(
        !accept && from === "hand" ? [candidate] : [],
      );
      expect(s.state.players[1]!.trash.map((card) => card.cardId)).toEqual(["EX9-072"]);
    },
  );
  it("waives color requirements when there are no face-up security cards", () =>
    expect(compiled.effects?.find((entry) => entry.trigger === "Static")).toMatchObject({
      actions: [{ kind: "WaiveColorRequirement", condition: { kind: "noFaceUpSecurity" } }],
    }));
  it("gives own DM Digimon +1000 DP per face-down digivolution card from security", () =>
    expect(compiled.effects?.find((entry) => entry.trigger === "AllTurns")).toMatchObject({
      isSecurity: true,
      actions: [
        {
          kind: "ModifyDP",
          amount: 1000,
          scaling: { unit: "targetFaceDownDigivolutionCards", per: 1, filter: { faceDown: true } },
        },
      ],
    }));
  it("trades the bottom security card for this card as face-up bottom security", () => {
    expect(compiled.effects?.find((entry) => entry.trigger === "Main")?.actions).toEqual([
      {
        effectTextPart: "[Main] Add your bottom security card to the hand.",
        kind: "SecurityManipulation",
        op: "toHand",
        controller: "mine",
        amount: 1,
        toTop: false,
      },
      {
        effectTextPart: "Then, place this card face up as the bottom security card.",
        kind: "SecurityManipulation",
        op: "placeAsSecurity",
        controller: "mine",
        toTop: false,
        faceUp: true,
      },
    ]);
    expect(compiled.effects?.find((entry) => entry.trigger === "Security")).toMatchObject({
      isSecurity: true,
      actions: [
        { kind: "PlayWithoutCost", from: ["hand", "trash"], payCost: false, target: { filter: { playCostLte: 5 } } },
      ],
    });
  });
  it("adds the bottom security card to hand and places itself face-up at security bottom", async () => {
    const s = setupEngine(
      { 0: { hand: [{ card: "EX9-072", as: "source" }], security: ["BT1-009", "BT1-010"] } },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true },
    );

    s.state.memory = 5;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("source").instanceId })).toEqual({
      ok: true,
    });
    await settle();

    expect(s.state.players[0]!.hand.map(({ cardId }) => cardId)).toEqual(["BT1-010"]);
    expect(s.state.players[0]!.security.map((card) => card.cardId)).toEqual(["BT1-009", "EX9-072"]);
    expect(s.state.players[0]!.security.at(-1)?.faceUp).toBe(true);
    expect(s.state.memory).toBe(3);
    expect(s.state.pendingDecision).toBeUndefined();
  });
  it("places itself face-up at security bottom even when security was empty", async () => {
    const s = setupEngine({ 0: { hand: [{ card: "EX9-072", as: "source" }] } }, { autoOrderTriggers: true });

    s.state.memory = 5;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("source").instanceId })).toEqual({
      ok: true,
    });
    await settle();

    expect(s.state.players[0]!.security).toHaveLength(1);
    expect(s.state.players[0]!.security[0]).toMatchObject({ cardId: "EX9-072", faceUp: true });
    expect(s.state.players[0]!.hand).toHaveLength(0);
    expect(s.state.memory).toBe(3);
    expect(s.state.pendingDecision).toBeUndefined();
  });
  it("scales the security DM Digimon DP bonus from its face-down sources", async () => {
    const s = setupEngine({
      0: {
        security: [{ card: "EX9-072", as: "source", faceUp: true }],
        battleArea: [
          {
            card: "EX9-007",
            as: "host",
            dp: 3000,
            under: [
              { card: "BT1-009", faceUp: false },
              { card: "BT1-010", faceUp: false },
            ],
          },
          { card: "EX9-010", as: "secondHost", dp: 3000, under: [{ card: "BT1-009", faceUp: false }] },
        ],
      },
    });
    expect(s.perm("host").stack).toHaveLength(2);
    expect(s.perm("host").stack.every((card) => card.faceUp === false)).toBe(true);
    await s.ready();
    expect(s.inst("source").faceUp).toBe(true);
    await s.engine.recomputeContinuousEffects();

    expect(s.perm("host").currentDP).toBe(5000);
    expect(s.perm("secondHost").currentDP).toBe(4000);
  });
  it("plays a qualifying DM Digimon from hand when its security effect triggers", async () => {
    const s = setupEngine(
      {
        0: { security: [{ card: "EX9-072", as: "source", faceUp: true }], hand: ["EX9-010"] },
        1: { battleArea: [{ card: "BT1-009", as: "attacker" }] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.turnSeat = 1;
    s.state.memory = 3;
    await s.ready();
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard?.cardId === "EX9-010"));

    expect(s.state.players[0]!.battleArea.some((permanent) => permanent.topCard?.cardId === "EX9-010")).toBe(true);
    expect(s.state.players[0]!.hand.some((card) => card.cardId === "EX9-010")).toBe(false);
    expect(s.state.players[0]!.security).toHaveLength(0);
    expect(s.state.memory).toBe(3);
    expect(s.state.pendingDecision).toBeUndefined();
  });
});

describe("EX9-072 File Island — KB Q&A rulings", () => {
  it("ignores its color requirement with 0 security cards (Q4835)", async () => {
    const s = setupEngine({ 0: { hand: [{ card: "EX9-072", as: "source" }] } }, { autoOrderTriggers: true });
    s.state.memory = 5;
    await s.ready();
    expect(s.state.players[0]!.security).toHaveLength(0);
    expect(s.state.players[0]!.battleArea).toHaveLength(0);

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("source").instanceId })).toEqual({
      ok: true,
    });
    await settle();
    expect(s.state.memory).toBe(3);
  });

  it("with 0 security cards adds nothing and only places itself in security (Q4836)", async () => {
    const s = setupEngine(
      { 0: { hand: [{ card: "EX9-072", as: "source" }, "BT1-009"], deck: ["BT1-010"] } },
      { autoOrderTriggers: true },
    );
    s.state.memory = 5;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("source").instanceId })).toEqual({
      ok: true,
    });
    await settle();

    expect(s.state.players[0]!.hand.map(({ cardId }) => cardId)).toEqual(["BT1-009"]);
    expect(s.state.players[0]!.deck.map(({ cardId }) => cardId)).toEqual(["BT1-010"]);
    expect(s.state.players[0]!.security.map(({ instanceId, faceUp }) => [instanceId, faceUp])).toEqual([
      [s.inst("source").instanceId, true],
    ]);
  });

  it("stays a revealed security card that counts like any other security card (Q4837)", async () => {
    const s = setupEngine(
      {
        0: {
          hand: [
            { card: "EX9-072", as: "source" },
            { card: "EX9-072", as: "second" },
          ],
          security: ["BT1-009", "BT1-010"],
        },
        1: { battleArea: [{ card: "BT1-037", as: "attacker" }], deck: ["BT1-009"] },
      },
      { autoOrderTriggers: true, autoDeclineOptional: true },
    );
    s.state.memory = 5;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("source").instanceId })).toEqual({
      ok: true,
    });
    await settle();
    expect(s.state.players[0]!.security.map(({ cardId, faceUp }) => [cardId, faceUp])).toEqual([
      ["BT1-009", false],
      ["EX9-072", true],
    ]);
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("second").instanceId })).toEqual({
      ok: false,
      reason: "color-requirement-unmet",
    });

    s.state.turnSeat = 1;
    s.state.memory = 3;
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => !observe(s.engine).isAttacking() && s.state.pendingDecision === undefined);
    expect(s.state.players[0]!.security.map(({ cardId, faceUp }) => [cardId, faceUp])).toEqual([["EX9-072", true]]);
  });

  it("performs the security check with the face-up card left revealed and activates its [Security] effect (Q4838)", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "BT1-009", as: "attacker" }] },
        1: {
          security: [{ card: "EX9-072", as: "island", faceUp: true }],
          hand: [{ card: "EX9-009", as: "candidate" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoOrderTriggers: true },
    );
    s.state.memory = 3;
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => !observe(s.engine).isAttacking() && s.state.pendingDecision === undefined);

    expect(s.events.some((event) => event.kind === "securityChecked")).toBe(true);
    expect(s.decisions.some(({ req }) => req.sourceCardId === "EX9-072")).toBe(true);
    expect(s.state.players[1]!.battleArea.map(({ topCard }) => topCard.cardId)).toEqual(["EX9-009"]);
    expect(s.state.players[1]!.security).toHaveLength(0);
    expect(s.state.players[1]!.trash.map(({ cardId }) => cardId)).toEqual(["EX9-072"]);
  });
});
