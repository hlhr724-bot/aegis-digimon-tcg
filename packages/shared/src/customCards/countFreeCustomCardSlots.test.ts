import { expect, it } from "vitest";
import { listFreeCustomCardNumbers } from "#shared/customCards/listFreeCustomCardNumbers";
import { countFreeCustomCardSlots } from "#shared/customCards/countFreeCustomCardSlots";

it.each([
  ["an empty set", [], 120],
  ["a set with gaps between its numbers", [2, 40], 118],
  ["a set that is near the highest card number", [997], 119],
  ["a set at the highest card number", [999], 119],
  ["a full set", Array.from({ length: 121 }, (_, index) => index + 1), 0],
])("counts the cards that still fit in %s", (_, cardNumbers, count) => {
  expect(countFreeCustomCardSlots({ cardCount: cardNumbers.length })).toBe(count);
});

it("wraps after the last number without reusing active or retired cards", () => {
  const free = listFreeCustomCardNumbers({ cardNumbers: [2, 998], retiredCardNumbers: [1, 4] });
  expect(free.slice(0, 4)).toEqual([999, 3, 5, 6]);
  expect(free).toHaveLength(118);
  expect(listFreeCustomCardNumbers({ cardNumbers: [], retiredCardNumbers: [999] })[0]).toBe(1);
  expect(
    countFreeCustomCardSlots({ cardCount: 0, retiredCardNumbers: Array.from({ length: 999 }, (_, i) => i + 1) }),
  ).toBe(0);
});
