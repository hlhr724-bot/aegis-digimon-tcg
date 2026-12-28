import { describe, expect, it } from "vitest";
import { splitCardText } from "#api/customCards/suggestion/splitCardText";

function listClauses(text: string): string[][] {
  return splitCardText(text).map((clause) => [clause.kind, clause.text]);
}

describe("splitting card text into clauses", () => {
  it("separates digivolution costs, keywords, untimed text and timed text", () => {
    expect(
      listClauses(
        "[Digivolve] Lv.3 w/[ACCEL] trait: Cost 2\n＜Jamming＞ ＜Blocker＞\nThis Digimon can't be blocked.\n[On Play] ＜Draw 1＞.\n[Main] Gain 1 memory.",
      ),
    ).toEqual([
      ["digivolution", "[Digivolve] Lv.3 w/[ACCEL] trait: Cost 2"],
      ["keyword", "＜Jamming＞"],
      ["keyword", "＜Blocker＞"],
      ["untimed", "This Digimon can't be blocked."],
      ["timed", "[On Play] ＜Draw 1＞."],
      ["timed", "[Main] Gain 1 memory."],
    ]);
  });

  it("returns each part once when costs and keywords share a line", () => {
    expect(listClauses("[Digivolve] [Tommy Himi]: Cost 3 [Digivolve] [Kumamon]: Cost 1 ＜Raid＞")).toEqual([
      ["digivolution", "[Digivolve] [Tommy Himi]: Cost 3"],
      ["digivolution", "[Digivolve] [Kumamon]: Cost 1"],
      ["keyword", "＜Raid＞"],
    ]);
  });

  it("finds nothing in blank text", () => {
    expect(splitCardText(" \n ")).toEqual([]);
  });
});
