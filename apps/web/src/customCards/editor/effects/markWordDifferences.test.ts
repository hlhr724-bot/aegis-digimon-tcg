import { describe, expect, it } from "vitest";
import { markWordDifferences } from "@/customCards/editor/effects/markWordDifferences";

function mark(params: { sentence: string; wording: string }): string {
  return markWordDifferences(params)
    .map(({ text, isDifferent }) => (isDifferent ? `*${text}*` : text))
    .join(" ");
}

describe("marking the words of an official wording that differ", () => {
  it.each([
    ["Gain 9 memory.", "Gain 1 memory.", "Gain *1* memory."],
    ["＜draw 1＞, then sing.", "＜Draw 1＞.", "＜Draw 1＞."],
    [
      "Delete 1 of your opponent's Digimon.",
      "Delete 1 of your opponent's Digimon with 5000 DP or less.",
      "Delete 1 of your opponent's Digimon *with 5000 DP or less.*",
    ],
    ["Sing a song", "Trash your hand", "*Trash your hand*"],
    [
      "Gain 1 memory",
      "＜Security Attack -1＞ and ＜Security Attack +1＞",
      "*＜Security Attack -1＞ and ＜Security Attack +1＞*",
    ],
  ])("compares %s with %s", (sentence, wording, expected) => {
    expect(mark({ sentence, wording })).toBe(expected);
  });
});
