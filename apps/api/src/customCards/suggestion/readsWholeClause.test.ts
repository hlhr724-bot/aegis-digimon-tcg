import { describe, expect, it } from "vitest";
import { readsWholeClause } from "#api/customCards/suggestion/readsWholeClause";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

const reminders: ReadonlySet<string> = new Set();
const draw = (amount: number): ScriptPiece => ({
  effects: [{ trigger: "OnPlay", actions: [{ kind: "Draw", controller: "mine", amount }] }],
});

describe("checking that a script covers its whole clause", () => {
  it.each([
    ["[On Play] ＜Draw 2＞.", true],
    ["[On Play] ＜Draw 3＞.", false],
    ["[On Play] ＜Draw 2＞. Then, 1 of your blue Digimon gets +4000 DP.", false],
  ])("compares every printed value: %s", (text, isWhole) => {
    expect(readsWholeClause({ found: { piece: draw(2), cardIds: [] }, text, reminders })).toBe(isWhole);
  });

  it("accepts a value that another effect of the same script writes", () => {
    const { effects } = draw(2);
    const piece = { effects: [...effects, ...draw(3).effects] };
    const text = "[On Play] ＜Draw 2＞. [On Play] ＜Draw 3＞.";
    expect(readsWholeClause({ found: { piece, cardIds: [] }, text, reminders })).toBe(true);
  });

  it("excuses a reviewed card only for the kind of gap that was reviewed", () => {
    const reviewedForNumbers = "BT7-063";
    const check = (text: string) =>
      readsWholeClause({ found: { piece: draw(2), cardIds: [reviewedForNumbers] }, text, reminders });
    expect(check("[On Play] ＜Draw 2＞ for every 5 cards.")).toBe(true);
    expect(check("[On Play] ＜Draw 2＞ for a red card.")).toBe(false);
  });
});
