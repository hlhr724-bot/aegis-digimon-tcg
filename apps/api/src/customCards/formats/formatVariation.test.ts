import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { describe, expect, it } from "vitest";
import { FormatSupport } from "#api/customCards/formats/FormatCheck";
import type { FormatCheck } from "#api/customCards/formats/FormatCheck";
import { isFaithfulVariation } from "#api/customCards/formats/isFaithfulVariation";
import { listRejectedFormats } from "#api/customCards/formats/listRejectedFormats";
import { shiftScriptColors } from "#api/customCards/formats/shiftScriptColors";
import { shiftTextColors } from "#api/customCards/formats/shiftTextColors";
import { varyFormatValues } from "#api/customCards/formats/varyFormatValues";

const createScript = ({ amount, color, name }: { amount: number; color: string; name: string }) =>
  JSON.stringify({
    effects: [
      {
        trigger: "OnPlay",
        actions: [
          {
            kind: "ModifyDP",
            target: {
              filter: { controller: "mine", colors: [color], nameOrTrait: [{ tokens: [name], match: "name" }] },
              count: 1,
            },
            amount,
            duration: "forTheTurn",
          },
        ],
      },
    ],
  });
const createText = ({ amount, color, name }: { amount: number; color: string; name: string }) =>
  `[On Play] 1 of your ${color} Digimon with [${name}] in its name gets +${amount} DP for the turn.`;

describe("varying an official text", () => {
  it("changes repeated values to different ones, or to the same one when they belong together", () => {
    const change = { values: [2, "Agumon", 2, 3000, 0], variation: 1, isFixed: () => false } as const;
    const [first, name, second, dp, zero] = varyFormatValues({ ...change, isTogether: false });
    expect([first, second, dp, zero]).toEqual([3, 5, 4000, 0]);
    expect(name).not.toBe("Agumon");
    expect(varyFormatValues({ ...change, isTogether: true }).filter((value) => value === 3)).toHaveLength(2);
  });

  it("changes colors but no names or Token facts", () => {
    expect(
      shiftTextColors({ text: "[Red Ox] and 1 Red card (Digimon/Purple/3000 DP) or white card", variation: 1 }),
    ).toBe("[Red Ox] and 1 Blue card (Digimon/Purple/3000 DP) or red card");
  });

  it("changes the color values of a script and nothing else", () => {
    const script = JSON.stringify({ colors: ["White"], color: "otherThanRed", tokens: ["Red Ox"], count: 1 });
    expect(JSON.parse(shiftScriptColors({ script, variation: 2 }))).toEqual({
      colors: ["Blue"],
      color: "otherThanYellow",
      tokens: ["Red Ox"],
      count: 1,
    });
  });
});

describe("comparing a variation with the official script", () => {
  const official = { amount: 2000, color: "Red", name: "Agumon" };
  const varied = { amount: 3000, color: "Blue", name: "Saltmon" };
  const check = (written: typeof varied) =>
    isFaithfulVariation({
      official: {
        script: shiftScriptColors({ script: createScript(official), variation: 1 }),
        text: createText({ ...official, color: "blue" }),
        values: [1, official.name, official.amount],
      },
      varied: {
        script: createScript(written),
        text: createText({ ...varied, color: "blue" }),
        values: [1, varied.name, varied.amount],
      },
      reminders: new Set(),
    });

  it("accepts a script with every new value", () => {
    expect(check(varied)).toBe(true);
  });

  it.each([{ amount: 2000 }, { color: "Red" }, { name: "Agumon" }])("refuses a script that keeps %j", (kept) => {
    expect(check({ ...varied, ...kept })).toBe(false);
  });

  it("lists the formats without a script or with a wrong variation", () => {
    const format = {
      key: "",
      section: CustomTextSection.EFFECT.value,
      template: "",
      values: [],
      text: "Official text",
      script: "{}",
    } satisfies Partial<FormatCheck>;
    expect(
      listRejectedFormats([
        { ...format, cardIds: ["BT1-001"], support: FormatSupport.NONE.value, variations: [] },
        { ...format, cardIds: ["BT1-002"], support: FormatSupport.FIXED.value, variations: [] },
        {
          ...format,
          cardIds: ["BT1-003"],
          support: FormatSupport.EVERY_VALUE.value,
          variations: [{ text: "Varied text", script: "{}", isFaithful: false }],
        },
      ]),
    ).toEqual(["BT1-001 none: Official text", "BT1-003 everyValue: Varied text"]);
  });
});
