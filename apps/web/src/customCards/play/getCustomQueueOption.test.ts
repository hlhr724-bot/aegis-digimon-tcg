import { expect, it } from "vitest";
import type { CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import { getCustomQueueOption } from "@/customCards/play/getCustomQueueOption";

const request: CustomMatchRequest = {
  customBuild: { setId: "K7M4Q2XP", build: 3 },
  mode: "queue",
  deck: { name: "Tide", mainDeck: [], eggDeck: [] },
};

it("asks for any set by default and for the exact build when the player limits the match", () => {
  expect(getCustomQueueOption(request)).toBe("any");
  expect(getCustomQueueOption({ ...request, queueScope: "any_set" })).toBe("any");
  expect(getCustomQueueOption({ ...request, queueScope: "same_build" })).toBe("K7M4Q2XP:3");
});

it.each(["bot", "private_automatic", "private_manual"] as const)("sends no queue choice for %s", (mode) => {
  expect(getCustomQueueOption({ ...request, mode })).toBeUndefined();
});
