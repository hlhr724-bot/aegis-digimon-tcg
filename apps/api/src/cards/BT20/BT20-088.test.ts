import { describe, expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared";
import { advance } from "../../engine/testkit/advance.js";
import { finishTurnLoop } from "../../engine/testkit/finishTurnLoop.js";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import { compiled } from "./BT20-088.js";
import "./index.js";

describe("BT20-088 Violet Inboots", () => {
  it("gains memory only when the opponent has a Digimon", () => {
    expect(compiled.effects.find((entry) => entry.trigger === "StartOfYourMainPhase")).toMatchObject({
      actions: [
        {
          kind: "GainMemory",
          amount: 1,
          condition: {
            kind: "opponentHas",
            filter: { controllerDefault: "opponent", kind: ["Digimon"], zone: "battleArea" },
          },
        },
      ],
    });
  });

  it("publishes the catalog identity and complete compiled coverage", () => {
    expect(getCardDefinition("BT20-088")).toMatchObject({
      cardId: "BT20-088",
      nameEn: "Violet Inboots",
      colors: ["Purple"],
      kinds: ["Tamer"],
      playCost: 3,
      dp: 0,
      forms: ["-"],
      attributes: ["-"],
      types: ["LIBERATOR"],
      effectText: expect.stringContaining("If your opponent has a Digimon"),
      securityEffectText: "[Security] Play this card without paying the cost.",
    });
    expect(compiled.coverage).toBe("full");
    expect(compiled.residual).toEqual([]);
  });

  it.each([true, false])(
    "gains one memory at the natural start of Main only with an opponent Digimon (has=%s)",
    async (hasOpponent) => {
      const s = setupEngine({
        0: { battleArea: [{ card: "BT20-088", as: "tamer" }], deck: ["BT1-010", "BT1-010"] },
        1: {
          battleArea: hasOpponent ? [{ card: "BT1-010", as: "opponentDigimon" }] : [],
          deck: ["BT1-010", "BT1-010"],
        },
      });
      s.state.memory = 1;
      await s.ready();
      const turn = s.engine.runOneTurn();
      await advance(s.engine).waitForMainPhase(0);
      expect(s.state.memory).toBe(hasOpponent ? 2 : 1);
      advance(s.engine).endMainPhaseIfOpen(0);
      await turn;
    },
  );

  it("gates the reduced Ghost digivolution on suspending this Tamer", () => {
    expect(compiled.effects.find((entry) => entry.trigger === "YourTurn")).toMatchObject({
      actions: [
        {
          kind: "SubTrigger",
          event: "onDeletionOf",
          sourceFilter: { nameOrTrait: [{ tokens: ["Ghost"], match: "trait" }] },
          actions: [
            {
              kind: "Digivolve",
              target: { filter: { controller: "mine", kind: ["Digimon"], zone: "battleArea" } },
              into: { nameOrTrait: [{ tokens: ["Ghost"], match: "trait" }] },
              payCost: true,
              reduceCost: 2,
              cost: { kind: "suspend", target: { isSelf: true } },
              abortOnDecline: true,
            },
          ],
        },
      ],
    });
  });

  it.each([true, false])("naturally evolves a Digimon after an own Ghost is deleted (accept=%s)", async (accept) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT20-088", as: "tamer" },
            { card: "BT20-063", as: "deletedGhost", dp: 1000 },
            { card: "BT20-067", as: "recipient", dp: 5000 },
          ],
          hand: [{ card: "BT20-072", as: "evolution" }],
        },
        1: { battleArea: [{ card: "BT20-079", as: "blocker", dp: 12000, suspended: true }] },
      },
      { autoAcceptOptional: accept, autoDeclineOptional: !accept, autoSelectCards: true },
    );
    await s.ready();
    s.state.memory = 2;

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("deletedGhost").permanentId,
        target: { kind: "permanent", permanentId: s.perm("blocker").permanentId },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision === undefined);

    expect(s.perm("tamer").isSuspended).toBe(accept);
    expect(s.state.players[0]!.trash.some((card) => card.cardId === "BT20-063")).toBe(true);
    expect(s.state.memory).toBe(accept ? 1 : 2);
    expect(s.perm("recipient").topCard.cardId).toBe(accept ? "BT20-072" : "BT20-067");
  });

  it("does not offer the Ghost evolution when an own non-Ghost Digimon is deleted", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT20-088", as: "tamer" },
            { card: "BT10-071", as: "deletedNonGhost", dp: 1000 },
            { card: "BT20-067", as: "recipient", dp: 5000 },
          ],
          hand: [{ card: "BT20-072", as: "evolution" }],
        },
        1: { battleArea: [{ card: "BT20-079", as: "blocker", dp: 12000, suspended: true }] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.memory = 2;
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("deletedNonGhost").permanentId,
        target: { kind: "permanent", permanentId: s.perm("blocker").permanentId },
      }),
    ).toEqual({ ok: true });
    await settle(
      () =>
        s.state.pendingDecision === undefined && s.state.players[0]!.trash.some((card) => card.cardId === "BT10-071"),
    );
    expect(s.perm("tamer").isSuspended).toBe(false);
    expect(s.perm("recipient").topCard.cardId).toBe("BT20-067");
    expect(s.state.players[0]!.hand.map((card) => card.cardId)).toContain("BT20-072");
  });
});

it("orders its Ghost-deletion trigger with On Deletion effects after an end-of-turn Execute battle", async () => {
  const s = setupEngine(
    {
      0: {
        battleArea: [
          { card: "BT20-072", as: "executor", under: ["BT20-063"] },
          { card: "BT20-088", as: "tamer" },
          { card: "BT20-063", as: "recipient" },
        ],
        hand: [{ card: "BT20-072", as: "evolution" }],
        deck: ["BT1-009", "BT1-010", "BT1-011", "BT1-012"],
        security: ["BT1-009"],
      },
      1: {
        battleArea: [{ card: "BT1-084", as: "defender" }],
        security: ["BT1-027"],
        deck: ["BT1-027", "BT1-027", "BT1-027"],
      },
    },
    { autoOrderTriggers: false },
  );
  await s.ready();
  const loop = s.engine.startTurnLoop();
  try {
    await advance(s.engine).waitForMainPhase(0);
    expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "optional");
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: s.state.pendingDecision!.decisionId,
        response: { kind: "optional", accept: true },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: s.state.pendingDecision!.decisionId,
        response: { kind: "selectCards", instanceIds: [s.perm("defender").permanentId] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision !== undefined);

    const window = s.state.pendingDecision!;
    expect(window.kind).toBe("orderTriggers");
    expect(JSON.parse(window.payloadJson).triggerCardIds).toEqual(
      expect.arrayContaining(["BT20-063", "BT20-072", "BT20-088"]),
    );
  } finally {
    await finishTurnLoop({ setup: s, loop }).catch(() => undefined);
  }
});

it("plays the exact BT20-088 security instance for free after a public check", async () => {
  const s = setupEngine(
    { 0: { battleArea: [{ card: "BT1-010", as: "attacker" }] }, 1: { security: [{ card: "BT20-088", as: "tamer" }] } },
    { autoDeclineOptional: true, autoSelectCards: true },
  );
  const tamerId = s.inst("tamer").instanceId;
  s.state.memory = 3;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "attack",
      attackerPermanentId: s.perm("attacker").permanentId,
      target: { kind: "player" },
    }),
  ).toEqual({ ok: true });
  await settle(() => s.events.some((e) => e.kind === "securityChecked"));
  expect(s.events.some((e) => e.kind === "securityChecked")).toBe(true);
  expect(s.state.players[1]!.battleArea.map((p) => p.topCard.instanceId)).toContain(tamerId);
  expect(s.state.players[1]!.security).toHaveLength(0);
  expect(s.state.memory).toBe(3);
});
