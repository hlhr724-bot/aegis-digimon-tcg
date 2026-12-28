import { expect, it } from "vitest";
import { replaceClauseText } from "@/customCards/editor/effects/replaceClauseText";

const text = "[On Play] Draw 1.\nEveryone sings. Gain 1 memory.\nEveryone sings.";
const clause = "Everyone sings.";

it.each([
  [0, "Draw 2.", "[On Play] Draw 1.\nDraw 2. Gain 1 memory.\nEveryone sings."],
  [0, "", "[On Play] Draw 1.\nGain 1 memory.\nEveryone sings."],
  [1, "", "[On Play] Draw 1.\nEveryone sings. Gain 1 memory."],
  [2, "", undefined],
])("changes only occurrence %i of the sentence to “%s”", (occurrence, wording, expected) => {
  expect(replaceClauseText({ text, clause, occurrence, wording })).toBe(expected);
});

it("leaves no text when it removes the only sentence", () => {
  expect(replaceClauseText({ text: " Everyone\nsings. ", clause, occurrence: 0, wording: "" })).toBe("");
});
