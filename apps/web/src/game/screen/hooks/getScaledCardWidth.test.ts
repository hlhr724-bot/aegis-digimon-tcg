import { expect, it } from "vitest";
import { getScaledCardWidth } from "@/game/screen/hooks/getScaledCardWidth";

it.each([
  { width: 140, factor: 0.85, expected: 119 },
  { width: 48, factor: 0.85, expected: 44 },
  { width: 36, factor: 0.85, expected: 36 },
  { width: 36, factor: 1.3, expected: 47 },
])("scales $width by $factor to $expected without shrinking a touch target", ({ width, factor, expected }) => {
  expect(getScaledCardWidth({ width, factor })).toBe(expected);
});
