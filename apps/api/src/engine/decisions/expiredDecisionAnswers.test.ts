import { ArraySchema } from "@colyseus/schema";
import { GameState, PlayerState, type DecisionResponse } from "@aegis/shared";
import { describe, expect, it } from "vitest";
import { DecisionManager, type DecisionSpec } from "#api/engine/decisions/index";
import { makeInstance } from "#api/engine/testkit/harness";

function makeState(): GameState {
  const state = new GameState();
  state.players = new ArraySchema<PlayerState>();
  for (const seat of [0, 1] as const) {
    const player = new PlayerState();
    player.seat = seat;
    state.players[seat] = player;
  }
  return state;
}

async function expireWith(spec: Omit<DecisionSpec, "seat" | "promptText">, state = makeState()) {
  const manager = new DecisionManager(state, { requestDecision: () => undefined });
  const request = { ...spec, seat: 0, promptText: "Choose" } as DecisionSpec;
  const answer: Promise<DecisionResponse> = manager.request(request);
  expect(manager.expire()).toBe(true);
  expect(state.pendingDecision).toBeUndefined();
  const response = await answer;
  void manager.request(request);
  expect(manager.respond(0, state.pendingDecision!.decisionId, response)).toBe(true);
  return response;
}

describe("answers for a player whose clock ran out", () => {
  it("does nothing when no decision is open", () => {
    expect(new DecisionManager(makeState(), { requestDecision: () => undefined }).expire()).toBe(false);
  });

  it("fills a mandatory selection with the first offered cards", async () => {
    const options = { candidateInstanceIds: ["a", "b", "c"], min: 2, max: 2 };
    expect(await expireWith({ kind: "selectCards", options })).toEqual({
      kind: "selectCards",
      instanceIds: ["a", "b"],
    });
  });

  it("selects every candidate when fewer than the minimum exist", async () => {
    const options = { candidateInstanceIds: ["only"], min: 2, max: 2 };
    expect(await expireWith({ kind: "chooseTargets", options })).toEqual({
      kind: "chooseTargets",
      instanceIds: ["only"],
    });
  });

  it("skips repeated names when a selection needs different names", async () => {
    const state = makeState();
    const first = makeInstance("BT23-076", 0, false);
    const sameName = makeInstance("BT6-082", 0, false);
    const other = makeInstance("BT26-028", 0, false);
    state.players[0]!.hand.push(first, sameName, other);
    const options = {
      candidateInstanceIds: [first.instanceId, sameName.instanceId, other.instanceId],
      min: 2,
      max: 2,
      distinctNames: true,
    };
    expect(await expireWith({ kind: "selectCards", options }, state)).toEqual({
      kind: "selectCards",
      instanceIds: [first.instanceId, other.instanceId],
    });
  });

  it("uses an allowed combination when the targets share a budget", async () => {
    const options = {
      candidateInstanceIds: ["a", "b", "c"],
      min: 2,
      max: 2,
      allowedTargetCombinations: [["a"], ["b", "c"]],
    };
    expect(await expireWith({ kind: "chooseTargets", options })).toEqual({
      kind: "chooseTargets",
      instanceIds: ["b", "c"],
    });
  });

  it.each([{ purpose: "acceptedOptional" as const }, { declinesCost: true }, { canCancelActivation: true }])(
    "backs out of a selection the player may decline: %o",
    async (declinable) => {
      const options = { candidateInstanceIds: ["a", "b"], min: 2, max: 2, ...declinable };
      expect(await expireWith({ kind: "selectCards", options })).toEqual({ kind: "selectCards", instanceIds: [] });
    },
  );

  it("declines optional prompts and optional choices", async () => {
    expect(await expireWith({ kind: "optional" })).toEqual({ kind: "optional", accept: false });
    expect(await expireWith({ kind: "chooseOption", options: { declineIndex: 2 } })).toEqual({
      kind: "chooseOption",
      optionIndex: 2,
    });
  });

  it("keeps the offered order of cards and effects", async () => {
    expect(await expireWith({ kind: "orderCards", options: { candidateInstanceIds: ["a", "b"] } })).toEqual({
      kind: "orderCards",
      order: ["a", "b"],
    });
    expect(await expireWith({ kind: "orderTriggers", options: { triggerKeys: ["first", "second"] } })).toEqual({
      kind: "orderTriggers",
      order: ["first"],
    });
  });
});
