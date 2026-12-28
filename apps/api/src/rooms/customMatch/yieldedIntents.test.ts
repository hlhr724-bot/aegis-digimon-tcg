import { expect, it, vi } from "vitest";
import { YieldedIntentQueue } from "#api/rooms/customMatch/YieldedIntentQueue";

it("runs intents in order once the engine stops yielding", async () => {
  let isYielding = false;
  const queue = new YieldedIntentQueue({ isYielding: () => isYielding });
  const applied: string[] = [];
  expect(queue.defer(() => applied.push("direct"))).toBe(false);
  isYielding = true;
  expect(queue.defer(() => applied.push("first"))).toBe(true);
  await new Promise((resolve) => setImmediate(resolve));
  expect(applied).toEqual([]);
  isYielding = false;
  expect(queue.defer(() => applied.push("second"))).toBe(true);
  await vi.waitFor(() => expect(applied).toEqual(["first", "second"]));
  expect(queue.defer(() => {})).toBe(false);
});
