import type { CardEffect } from "@aegis/shared/effects/ir/card";
import { describe, expect, it } from "vitest";
import { printEditedEffect } from "@/customCards/editor/effects/printEditedEffect";

const draw: CardEffect = { trigger: "WhenMoving", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] };
const twice: CardEffect = { ...draw, actions: [{ kind: "Draw", controller: "mine", amount: 2 }] };

describe("printing edits to an effect", () => {
  it.each([
    ["[When Moving] draw 1", "[When Moving] draw 2"],
    [
      "[When Moving] ＜Draw 1＞. (Draw 1 card from your deck.)",
      "[When Moving] ＜Draw 2＞. (Draw 2 cards from your deck.)",
    ],
    ["[When Moving] Draw 1 card.", "[When Moving] Draw 2 cards."],
  ])("preserves the wording of %s", (original, expected) => {
    expect(printEditedEffect({ previous: draw, effect: twice, original })).toBe(expected);
  });

  it("keeps keywords while changing timing and frequency", () => {
    const effect: CardEffect = { ...draw, trigger: "OnPlay", frequency: "OncePerTurn" };
    expect(printEditedEffect({ previous: draw, effect, original: "[When Moving] ＜Draw 1＞." })).toBe(
      "[On Play][Once Per Turn] ＜Draw 1＞.",
    );
  });

  it("writes the new player and each action in order", () => {
    const effect: CardEffect = {
      ...draw,
      actions: [
        { kind: "GainMemory", amount: 2 },
        { kind: "Draw", controller: "opponent", amount: 1 },
      ],
    };
    expect(printEditedEffect({ previous: draw, effect, original: "[When Moving] Draw 1." })).toBe(
      "[When Moving] Gain 2 memory, then your opponent draws 1 card.",
    );
  });

  it("does not mistake a condition for the number of cards", () => {
    const effect: CardEffect = {
      ...draw,
      actions: [
        {
          kind: "ConditionalBranch",
          condition: { kind: "zoneCount", seat: "mine", zone: "trash", op: "gte", value: 1 },
          ifTrue: twice.actions,
        },
      ],
    };
    expect(printEditedEffect({ effect, original: "" })).toBe(
      "[When Moving] If your trash has at least 1 card, draw 2 cards.",
    );
  });

  it("leaves the condition alone when both values were the same", () => {
    const condition = { kind: "zoneCount", seat: "mine", zone: "trash", op: "gte", value: 1 } as const;
    const original = "[When Moving] If you have 1 or more cards in your trash, draw 1 card.";
    const result = printEditedEffect({ previous: { ...draw, condition }, effect: { ...twice, condition }, original });
    expect(result).toBe("[When Moving] If you have 1 or more cards in your trash, draw 2 cards.");
  });

  it("never rewrites an unrelated number when the wording and action are out of sync", () => {
    const original = "[When Moving] At level 1, draw 5.";
    expect(printEditedEffect({ original, previous: draw, effect: twice })).toBe("[When Moving] Draw 2 cards.");
  });

  it("does not erase the sentence when its only action is removed", () => {
    expect(
      printEditedEffect({ previous: draw, effect: { ...draw, actions: [] }, original: "[When Moving] Draw 1." }),
    ).toBeUndefined();
  });

  it("prints triggers with no bracketed label in the sentence", () => {
    const effect: CardEffect = { ...twice, trigger: "WhenBlocked" };
    expect(printEditedEffect({ original: "[When Moving] Draw 1.", previous: draw, effect })).toBe(
      "When blocked, draw 2 cards.",
    );
  });

  it("prints a passive keyword directly", () => {
    const effect: CardEffect = { trigger: "Static", actions: [], keywords: [{ keyword: "Blocker" }] };
    expect(printEditedEffect({ original: "＜Jamming＞", effect })).toBe("＜Blocker＞");
  });
});
