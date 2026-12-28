import type { DecisionResponse, Seat } from "@aegis/shared";
import { describe, expect, it } from "vitest";
import "../../cards/index.js";
import { setupEngine, settle } from "../testkit/harness.js";

type Scenario = ReturnType<typeof setupEngine>;

async function answerNextDecision(s: Scenario, kind: DecisionResponse["kind"], response: DecisionResponse) {
  await settle(() => s.state.pendingDecision?.kind === kind);
  const decision = s.decisions.at(-1)!;
  expect(decision.seat).toBe(0);
  expect(s.engine.applyIntent(0, { type: "respondDecision", decisionId: decision.req.decisionId, response })).toEqual({
    ok: true,
  });
  return decision.req;
}

function getZoneIds(s: Scenario, seat: Seat, zone: "deck" | "trash") {
  return s.state.players[seat]![zone].map(({ instanceId }) => instanceId);
}

describe("an effect returning several trash cards to a deck asks its controller for the order", () => {
  it.each([
    { owner: "its own", trashSeat: 0 as Seat, optionIndex: 0 },
    { owner: "the opponent's", trashSeat: 1 as Seat, optionIndex: 1 },
  ])("lets the Paladin Mode ACE player order $owner whole trash", async ({ trashSeat, optionIndex }) => {
    const trash = [
      { card: "BT1-009", as: "first" },
      { card: "BT1-010", as: "second" },
      { card: "BT1-084", as: "whiteLevelSeven" },
    ];
    const s = setupEngine(
      {
        0: { hand: [{ card: "BT17-077", as: "paladin" }], deck: ["BT1-011"], ...(trashSeat === 0 ? { trash } : {}) },
        1: { deck: ["BT1-012"], ...(trashSeat === 1 ? { trash } : {}) },
      },
      { autoOrderCards: false },
    );
    const order = ["whiteLevelSeven", "first", "second"].map((alias) => s.inst(alias).instanceId);
    s.state.memory = 9;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("paladin").instanceId })).toEqual({
      ok: true,
    });
    await answerNextDecision(s, "chooseOption", { kind: "chooseOption", optionIndex });
    const request = await answerNextDecision(s, "orderCards", { kind: "orderCards", order });
    await settle(() => getZoneIds(s, trashSeat, "trash").length === 0 && s.state.pendingDecision === undefined);

    expect(new Set(request.options?.candidateInstanceIds)).toEqual(new Set(order));
    expect(request.options?.orderDestination).toBe("deckBottom");
    expect(request.options?.visibleCards?.map(({ cardId }) => cardId).sort()).toEqual([
      "BT1-009",
      "BT1-010",
      "BT1-084",
    ]);
    expect(getZoneIds(s, trashSeat, "deck").slice(-3)).toEqual(order);
    expect(s.state.memory).toBe(3);
  });

  it("returns a single trash card without an order prompt", async () => {
    const s = setupEngine(
      {
        0: { hand: [{ card: "BT17-077", as: "paladin" }], deck: ["BT1-011"], trash: [{ card: "BT1-009", as: "only" }] },
        1: { deck: ["BT1-012"] },
      },
      { autoOrderCards: false },
    );
    s.state.memory = 9;
    await s.ready();

    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("paladin").instanceId })).toEqual({
      ok: true,
    });
    await answerNextDecision(s, "chooseOption", { kind: "chooseOption", optionIndex: 0 });
    await settle(() => getZoneIds(s, 0, "trash").length === 0 && s.state.pendingDecision === undefined);

    expect(s.decisions.some(({ req }) => req.kind === "orderCards")).toBe(false);
    expect(getZoneIds(s, 0, "deck").at(-1)).toBe(s.inst("only").instanceId);
  });

  it("puts the first ordered card on top when CatchMamemon returns cards from hand and trash", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT8-061", as: "thundermon" }],
          hand: [
            { card: "BT8-065", as: "catchMamemon" },
            { card: "BT11-068", as: "handMamemon" },
          ],
          trash: [{ card: "BT6-064", as: "trashMamemon" }],
          deck: ["BT1-011", "BT1-012"],
        },
        1: { deck: ["BT1-012"] },
      },
      { autoOrderCards: false },
    );
    const handId = s.inst("handMamemon").instanceId;
    const trashId = s.inst("trashMamemon").instanceId;
    s.state.memory = 9;
    await s.ready();

    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("thundermon").permanentId,
        instanceId: s.inst("catchMamemon").instanceId,
      }),
    ).toEqual({ ok: true });
    await answerNextDecision(s, "selectCards", { kind: "selectCards", instanceIds: [handId, trashId] });
    const request = await answerNextDecision(s, "orderCards", { kind: "orderCards", order: [trashId, handId] });
    await settle(() => s.state.pendingDecision === undefined && getZoneIds(s, 0, "trash").length === 0);

    expect(request.options?.orderDestination).toBe("deckTop");
    expect(getZoneIds(s, 0, "deck").slice(0, 2)).toEqual([trashId, handId]);
  });
});
