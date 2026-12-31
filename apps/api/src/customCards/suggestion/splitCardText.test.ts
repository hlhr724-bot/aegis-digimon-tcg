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

  it("ends a requirement at its cost and a sentence before its trailing keyword", () => {
    expect(
      listClauses(
        "[Digivolve] [Kumamon]: Cost 1This Digimon can't be blocked.＜Rush＞ (This Digimon can attack the turn it comes into play.)",
      ),
    ).toEqual([
      ["digivolution", "[Digivolve] [Kumamon]: Cost 1"],
      ["untimed", "This Digimon can't be blocked."],
      ["keyword", "＜Rush＞ (This Digimon can attack the turn it comes into play.)"],
    ]);
  });

  it.each([
    "[Digivolve] [Kumamon]: Cost 1 for each of your security cards",
    "[Digivolve] [Kumamon]: Cost 1/Lv.4 w/[Hybrid] trait: Cost 4",
  ])("keeps a cost that goes on in one clause: %s", (text) => {
    expect(listClauses(text)).toEqual([["digivolution", text]]);
  });

  it("separates lines that official cards print without a break", () => {
    expect(
      listClauses(
        "Digivolve: 2 from Lv.4 w/[Tide] in name When this Digimon attacks, it can't be blocked.You may play this card from your trash.",
      ),
    ).toEqual([
      ["digivolution", "Digivolve: 2 from Lv.4 w/[Tide] in name"],
      ["untimed", "When this Digimon attacks, it can't be blocked."],
      ["untimed", "You may play this card from your trash."],
    ]);
  });

  it("keeps a follow-up sentence with the sentence it belongs to", () => {
    const text = "When this card would be played, you may trash 1 card.If you did, reduce the play cost by 2.";
    expect(listClauses(text)).toEqual([["untimed", text]]);
  });

  it("separates a keyword printed after a timed effect", () => {
    expect(listClauses("[On Play] Gain 1 memory. ＜Blocker＞ (This Digimon can block.)")).toEqual([
      ["timed", "[On Play] Gain 1 memory."],
      ["keyword", "＜Blocker＞ (This Digimon can block.)"],
    ]);
  });

  it("finds nothing in blank text", () => {
    expect(splitCardText(" \n ")).toEqual([]);
  });
});
