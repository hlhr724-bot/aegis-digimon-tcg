import { describe, expect, it } from "vitest";
import { getCardDefinition } from "#shared/cards/registry";

describe("printed traits", () => {
  it.each([
    ["BT6-024", ["Rare Animal"]],
    ["BT9-111", ["NO DATA", "Royal Knight", "X Antibody"]],
    ["BT19-001", ["Minor", "Xros Heart"]],
    ["BT19-100", ["D-Reaper"]],
    ["BT20-073", ["Cyborg", "X Antibody", "Ghost"]],
    ["BT20-088", ["LIBERATOR"]],
    ["BT21-005", ["Swipe"]],
    ["BT24-099", ["Appmon"]],
    ["EX6-005", ["Armor"]],
  ])("stores the printed types of %s", (cardId, types) => {
    expect(getCardDefinition(cardId)?.types).toEqual(types);
  });
});
