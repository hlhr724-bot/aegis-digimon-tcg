import { describe, expect, it } from "vitest";
import { compareWording } from "@/customCards/editor/effects/compareWording";

const SIGNS = { kept: "", added: "+", removed: "-" };

function compare(params: { sentence: string; wording: string }): string {
  return compareWording(params)
    .map(({ text, change }) => (change === "kept" ? text : `${SIGNS[change]}[${text}]`))
    .join(" ");
}

describe("comparing an official wording with the sentence of the author", () => {
  it.each([
    ["Gain 9 memory.", "Gain 1 memory.", "Gain -[9] +[1] memory."],
    ["＜draw 1＞, then sing.", "＜Draw 1＞.", "＜Draw 1＞. -[then sing.]"],
    [
      "Delete 1 of your opponent's Digimon.",
      "Delete 1 of your opponent's Digimon with 5000 DP or less.",
      "Delete 1 of your opponent's Digimon +[with 5000 DP or less.]",
    ],
    [
      "[When Attacking] Draw 1.",
      "[On Play] [When Digivolving] Draw 1.",
      "-[[When Attacking]] +[[On Play] [When Digivolving]] Draw 1.",
    ],
    ["Sing a song", "Trash your hand", "-[Sing a song] +[Trash your hand]"],
    ["＜Security Attack -1＞", "＜Security Attack +1＞", "-[＜Security Attack -1＞] +[＜Security Attack +1＞]"],
  ])("compares %s with %s", (sentence, wording, expected) => {
    expect(compare({ sentence, wording }).toLowerCase()).toBe(expected.toLowerCase());
  });
});
