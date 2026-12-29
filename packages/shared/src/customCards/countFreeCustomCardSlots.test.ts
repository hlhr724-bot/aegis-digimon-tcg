import { expect, it } from "vitest";
import { countFreeCustomCardSlots } from "#shared/customCards/countFreeCustomCardSlots";

it.each([
  ["an empty set", [], 120],
  ["a set with gaps between its numbers", [2, 40], 118],
  ["a set that is near the highest card number", [997], 2],
  ["a set at the highest card number", [999], 0],
  ["a full set", Array.from({ length: 121 }, (_, index) => index + 1), 0],
])("counts the cards that still fit in %s", (_, cardNumbers, count) => {
  expect(countFreeCustomCardSlots({ cardNumbers })).toBe(count);
});
