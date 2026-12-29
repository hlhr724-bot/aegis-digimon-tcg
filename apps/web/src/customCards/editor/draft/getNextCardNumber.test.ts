import { expect, it } from "vitest";
import { getNextCardNumber } from "@/customCards/editor/draft/getNextCardNumber";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";

it("never reuses a retired number even when looking for gaps at the upper limit", () => {
  const set = createOwnSet({ retiredCardNumbers: [3, 4] });
  expect(getNextCardNumber(set)).toBe(5);
  expect(getNextCardNumber({ ...set, retiredCardNumbers: [3, 999] })).toBe(4);
});
