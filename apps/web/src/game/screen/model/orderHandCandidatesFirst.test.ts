import { describe, expect, it } from "vitest";
import type { HandEntry } from "@/game/piece/types";
import { orderHandCandidatesFirst } from "@/game/screen/model/orderHandCandidatesFirst";

const entries = ["a", "b", "c", "d"].map((instanceId): HandEntry => ({
  instanceId,
  cardId: "BT1-010",
  activatableEffectsJson: "[]",
  playableFromHand: false,
  projectedPlayCost: -1,
  digivolveTargetPermanentIds: [],
  linkTargetPermanentIds: [],
}));

const orderedIds = (candidateInstanceIds: string[]) =>
  orderHandCandidatesFirst({ entries, candidateInstanceIds }).map((entry) => entry.instanceId);

describe("orderHandCandidatesFirst", () => {
  it("puts the cards that answer the prompt first and keeps the player's order within each group", () => {
    expect(orderedIds(["d", "b"])).toEqual(["b", "d", "a", "c"]);
  });

  it("keeps the player's order when nothing or everything can be picked", () => {
    expect(orderedIds([])).toEqual(["a", "b", "c", "d"]);
    expect(orderedIds(["d", "c", "b", "a"])).toEqual(["a", "b", "c", "d"]);
  });
});
