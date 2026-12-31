import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import { describe, expect, it } from "vitest";
import { createExampleRequirement } from "@/customCards/editor/effects/createExampleRequirement";
import { getRequirementKey } from "@/customCards/editor/effects/getRequirementKey";

const LINES = [
  {
    text: "[Digivolve] Any singing [Agumon]: Cost 3",
    example: { digivolutionRequirement: [{ namesExact: ["Agumon"], cost: 3, isAlternate: true }] },
  },
  {
    text: "＜Digivolve: 4 from any singing card＞",
    example: { digivolutionRequirement: [{ namesExact: ["Agumon"], cost: 4, isAlternate: true }] },
  },
  {
    text: "[Burst Digivolve] A singing [Agumon]: Cost 0 by returning [Marcus Damon]",
    example: {
      digivolutionRequirement: [
        { namesExact: ["Agumon"], cost: 0, burstDigivolve: { returnTamerNamesExact: ["Marcus Damon"] } },
      ],
    },
  },
  {
    text: "[DNA Digivolve] Any singing card + [Garurumon]: Cost 0",
    example: { dnaDigivolveRequirement: [{ cost: 0, materials: [{ namesExact: ["Garurumon"] }, {}] }] },
  },
  {
    text: "[App Fusion] [Gatchmon] & a singing card: Cost 0",
    example: { appFusionRequirement: [{ names: ["Gatchmon", "Gabumon"], cost: 0 }] },
  },
  {
    text: "＜Assembly -4＞ 3 singing cards",
    example: { assemblyRequirement: [{ materials: [{ count: 1 }], reduceCost: 4 }] },
  },
  {
    text: "[DigiXros -2] 2 singing cards",
    example: { digiXrosRequirement: [{ materials: [{ names: ["Agumon"] }, { names: ["Gabumon"] }], count: 2 }] },
  },
];

describe("createExampleRequirement", () => {
  it.each(LINES)("writes a requirement that Aegis accepts for $text", ({ text, example }) => {
    const created = createExampleRequirement({ key: getRequirementKey(text)!, text });
    expect(created).toMatchObject(example);
    expect(validateCustomScript({ effects: [], coverage: "full", residual: [], ...created })).toMatchObject({
      isValid: true,
    });
  });

  it.each(["Digivolve this Digimon into a singing card.", "[On Play] DNA digivolve 2 Digimon.", "[Rule] Sings."])(
    "reads no requirement in %s",
    (text) => {
      expect(getRequirementKey(text)).toBeUndefined();
    },
  );
});
