import { afterEach, describe, expect, it } from "vitest";
import type { CustomMatchFailure } from "#api/engine/customCards/CustomMatchFailure";
import { CustomMatchFailureReason } from "#api/engine/customCards/CustomMatchFailureReason";
import { registerIrCard } from "#api/engine/effects/interpreter";
import { unregisterIrCard } from "#api/engine/effects/interpreter/registration/unregisterIrCard";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { setupEngine, settleAcrossTimers } from "#api/engine/testkit/harness";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";
import { syntheticDefinitions } from "#api/engine/testkit/syntheticDefinitions";
import "#api/cards/index";

const self = { filter: { isSelfRef: true }, count: 1, isSelf: true };
const draw = { trigger: "OnPlay", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] };
const payload = buildCustomPayload({ cards: [{ effects: [draw] }] });
const cardId = payload.cards[0]!.definition.cardId;
const officialId = "TEST-CUSTOM-MATCH-OFFICIAL";
const brokenEffect = { trigger: "OnPlay", actions: [{ kind: "NotAnAction" }] };
let release: (() => void) | undefined;

afterEach(() => {
  release?.();
  release = undefined;
  unregisterIrCard(officialId);
  syntheticDefinitions.clear();
});

function replaceScript(id: string, effects: unknown[]): void {
  registerIrCard(id, { coverage: "full", residual: [], effects } as never);
}

function setupCustomMatch(effects: unknown[]) {
  ({ release } = loadCustomPayload(payload));
  replaceScript(cardId, effects);
  const failures: CustomMatchFailure[] = [];
  const setup = setupEngine(
    { 0: { hand: [{ card: cardId, as: "custom" }], deck: Array(5).fill("BT1-009") } },
    { customMatch: { builds: [payload], onFailure: (failure) => failures.push(failure) } },
  );
  setup.state.memory = 5;
  return { setup, failures };
}

function play(setup: ReturnType<typeof setupEngine>, alias = "custom") {
  return setup.engine.applyIntent(0, { type: "playCard", instanceId: setup.inst(alias).instanceId });
}

describe("custom match limits", () => {
  it.each([
    [
      "an effect that activates itself",
      CustomMatchFailureReason.RECURSION_DEPTH.value,
      [
        { trigger: "OnPlay", actions: [{ kind: "ActivateMain" }] },
        { trigger: "Main", actions: [{ kind: "ActivateMain" }] },
      ],
    ],
    [
      "a huge repeat count",
      CustomMatchFailureReason.STEP_BUDGET.value,
      [
        {
          trigger: "OnPlay",
          actions: [
            {
              kind: "RepeatPerCount",
              countSource: "repeats",
              countScaling: { per: 1e-9, unit: "cards", filter: { controller: "mine", kind: ["Digimon"] } },
              action: { kind: "GainMemory", amount: 0 },
            },
          ],
        },
      ],
    ],
    [
      "a huge token count",
      CustomMatchFailureReason.STEP_BUDGET.value,
      [{ trigger: "OnPlay", actions: [{ kind: "PlayToken", tokens: ["Familiar Token"], count: 1e9, payCost: false }] }],
    ],
    [
      "a huge number of activations of an effect that the card does not have",
      CustomMatchFailureReason.STEP_BUDGET.value,
      [
        {
          trigger: "OnPlay",
          actions: [
            {
              kind: "ReactivateEffect",
              fromTrigger: "OnDeletion",
              count: 3,
              scaling: { per: 1e-9, unit: "cards", filter: { controller: "mine", kind: ["Digimon"] } },
            },
          ],
        },
      ],
    ],
    [
      "two triggers that start each other",
      CustomMatchFailureReason.STEP_BUDGET.value,
      [
        { trigger: "OnPlay", actions: [{ kind: "Suspend", target: self }] },
        ...[
          { event: "whenSuspended", kind: "Unsuspend" },
          { event: "whenUnsuspended", kind: "Suspend" },
        ].map(({ event, kind }) => ({
          trigger: "AllTurns",
          actions: [
            { kind: "SubTrigger", event, sourceFilter: { isSelfRef: true }, actions: [{ kind, target: self }] },
          ],
        })),
      ],
    ],
  ])("ends %s as a draw while another match keeps working", async (_description, reason, effects) => {
    const { setup, failures } = setupCustomMatch(effects);
    const neighbour = setupEngine({ 0: { hand: [{ card: "BT1-009", as: "official" }] } });
    neighbour.state.memory = 5;
    await Promise.all([setup.ready(), neighbour.ready()]);
    expect(play(setup)).toEqual({ ok: true });
    expect(play(neighbour, "official")).toEqual({ ok: true });
    await settleAcrossTimers(() => neighbour.state.players[0]!.battleArea.length === 1);
    await settleAcrossTimers(() => setup.state.gameOver);
    expect(failures).toEqual([{ reason, cardId, message: expect.any(String) }]);
    expect(setup.engine.customMatch?.failure).toEqual(failures[0]);
    expect(setup.events.filter(({ kind }) => kind === "gameOver" || kind === "actionRejected")).toEqual([
      { kind: "gameOver", result: { outcome: "draw" }, reason: "effect" },
    ]);
    expect(neighbour.state.gameOver).toBe(false);
    expect(neighbour.state.players[0]!.battleArea).toHaveLength(1);
  });

  it("gives other work a turn and refuses new actions while a long resolution runs", async () => {
    const { setup } = setupCustomMatch([
      { trigger: "OnPlay", actions: [{ kind: "Suspend", target: self }] },
      {
        trigger: "AllTurns",
        actions: [
          {
            kind: "SubTrigger",
            event: "whenSuspended",
            sourceFilter: { isSelfRef: true },
            actions: [{ kind: "Unsuspend", target: self }],
          },
        ],
      },
      {
        trigger: "AllTurns",
        actions: [
          {
            kind: "SubTrigger",
            event: "whenUnsuspended",
            sourceFilter: { isSelfRef: true },
            actions: [
              { kind: "ModifyDP", target: self, amount: 1000, duration: "forTheTurn" },
              { kind: "Suspend", target: self },
            ],
          },
        ],
      },
    ]);
    await setup.ready();
    play(setup);
    await settleAcrossTimers(() => setup.engine.customMatch?.isYielding === true || setup.state.gameOver);
    expect(setup.state.gameOver).toBe(false);
    expect(setup.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: false, reason: "decision-pending" });
    expect(setup.engine.applyIntent(1, { type: "surrender" })).toEqual({ ok: true });
    expect(setup.state).toMatchObject({ gameOver: true, winnerSeat: 0 });
    expect(setup.engine.customMatch?.failure).toBeUndefined();
  });
});

describe("effect errors", () => {
  it("ends a custom match as a draw that names the card", async () => {
    const { setup, failures } = setupCustomMatch([brokenEffect]);
    await setup.ready();
    expect(play(setup)).toEqual({ ok: true });
    await settleAcrossTimers(() => setup.state.gameOver);
    expect(failures).toEqual([
      { reason: CustomMatchFailureReason.UNEXPECTED_ERROR.value, cardId, message: expect.any(String) },
    ]);
    expect(setup.events.some(({ kind }) => kind === "actionRejected")).toBe(false);
    expect(setup.events).toContainEqual({ kind: "gameOver", result: { outcome: "draw" }, reason: "effect" });
  });

  it("ends the turn loop of a custom match as a draw", async () => {
    const { setup, failures } = setupCustomMatch([{ ...brokenEffect, trigger: "StartOfYourTurn" }]);
    setup.putOnBoard(0, cardId);
    await setup.engine.startTurnLoop();
    expect(setup.state.gameOver).toBe(true);
    expect(failures).toMatchObject([{ reason: CustomMatchFailureReason.UNEXPECTED_ERROR.value, cardId }]);
    expect(setup.events.some(({ kind }) => kind === "actionRejected")).toBe(false);
  });

  it("still rejects the action and continues an official match", async () => {
    syntheticDefinitions.set(officialId, { ...payload.cards[0]!.definition, custom: undefined, cardId: officialId });
    replaceScript(officialId, [brokenEffect]);
    const setup = setupEngine({ 0: { hand: [{ card: officialId, as: "official" }] } });
    setup.state.memory = 5;
    await setup.ready();
    expect(play(setup, "official")).toEqual({ ok: true });
    await settleAcrossTimers(() => setup.events.some(({ kind }) => kind === "actionRejected"));
    expect(setup.events).toContainEqual(expect.objectContaining({ kind: "actionRejected", intent: "playCard" }));
    expect(setup.state.gameOver).toBe(false);
    expect(setup.engine.customMatch).toBeUndefined();
  });
});
