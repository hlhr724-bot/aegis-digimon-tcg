import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { expect, it } from "vitest";
import { addOfficialEffect } from "@/customCards/editor/effects/addOfficialEffect";

const officialEffect = {
  trigger: "Main",
  description: "[Main] Draw 1.",
  frequency: "OncePerTurn",
  sharedUseKey: "draw",
  actions: [{ kind: "Draw", controller: "mine", amount: 1 }],
};
const empty: CompiledCard = { coverage: "full", residual: [], effects: [] };
const params = {
  officialScript: JSON.stringify({ effects: [officialEffect] }),
  section: CustomTextSection.EFFECT.value,
  isDual: false,
};

it("adds official effects under the sentence of the author without sharing a use limit", () => {
  const first = addOfficialEffect({ ...params, script: empty, sentence: "[Main] Sing." });
  const second = first && addOfficialEffect({ ...params, script: first, sentence: "[Main] Dance." });
  expect(second?.effects.map(({ description }) => description)).toEqual(["[Main] Sing.", "[Main] Dance."]);
  expect(new Set(second?.effects.map(({ sharedUseKey }) => sharedUseKey)).size).toBe(2);
});

it("adds a security effect under a [Security] sentence of the main text", () => {
  const officialScript = JSON.stringify({
    effects: [{ ...officialEffect, trigger: "Security", isSecurity: true, description: undefined }],
  });
  const security = { ...params, script: empty, officialScript };
  expect(addOfficialEffect({ ...security, sentence: "[Security] Sing." })?.effects).toHaveLength(1);
  expect(addOfficialEffect({ ...security, sentence: "[Main] Sing." })).toBeUndefined();
});

it("refuses an effect that would land in another section or that is not valid", () => {
  expect(addOfficialEffect({ ...params, script: empty, sentence: "Sing.", isDual: true })).toBeUndefined();
  expect(addOfficialEffect({ ...params, script: empty, sentence: "Sing.", officialScript: "{" })).toBeUndefined();
});
