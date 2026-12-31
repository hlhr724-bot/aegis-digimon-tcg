import { describe, expect, it } from "vitest";
import { readAssemblyLevelRule } from "#shared/effects/readAssemblyLevelRule";
import { readTamerOntoDigivolveSpec } from "#shared/effects/readTamerOntoDigivolveSpec";
import type { CardEffect } from "#shared/effects/ir/card";

const createEffect = (action: object) =>
  ({ trigger: "Static", actions: [{ kind: "Digivolve", ...action }] }) as unknown as CardEffect;

describe("digivolving onto a Tamer", () => {
  it("reads the Tamer, the treated level and colors, and the printed cost", () => {
    const effect = createEffect({
      target: { filter: { kind: ["Tamer"], colors: ["Green"] } },
      asLevel: 3,
      virtualBase: { level: 3, colors: ["Black"] },
      costOverride: 2,
    });
    expect(readTamerOntoDigivolveSpec([effect])).toEqual({
      asLevel: 3,
      baseColors: ["Green"],
      asColors: ["Black"],
      costOverride: 2,
    });
  });

  it("reads a named Tamer", () => {
    const filter = { kind: ["Tamer"], nameOrTrait: [{ tokens: ["Tide Keeper"], match: "nameExact" }] };
    expect(readTamerOntoDigivolveSpec([createEffect({ onto: { filter }, asLevel: 4 })])).toEqual({
      asLevel: 4,
      baseNames: ["Tide Keeper"],
    });
  });

  it.each([
    ["a Digimon base", createEffect({ target: { filter: { kind: ["Digimon"] } }, asLevel: 3 })],
    ["no treated level", createEffect({ target: { filter: { kind: ["Tamer"] } } })],
    ["a timed effect", { ...createEffect({ target: { filter: { kind: ["Tamer"] } }, asLevel: 3 }), trigger: "OnPlay" }],
  ])("finds nothing for %s", (_, effect) => {
    expect(readTamerOntoDigivolveSpec([effect as CardEffect])).toBeUndefined();
  });
});

it("reads the level that a card has only for one Assembly", () => {
  expect(readAssemblyLevelRule("This card is also treated as level 3 for [Tide Union]'s assembly.")).toEqual({
    level: 3,
    assembledName: "Tide Union",
  });
  expect(readAssemblyLevelRule("This card is also treated as level 3.")).toBeUndefined();
});
