import { CustomTextSection } from "#shared/customCards/CustomTextSection";
import { describe, expect, it } from "vitest";
import { getHalfScriptedSentences } from "#shared/customCards/getHalfScriptedSentences";
import { hasCustomScriptForTexts } from "#shared/customCards/hasCustomScriptForTexts";
import { customOnlyScriptGrammar } from "#shared/customCards/script/customOnlyScriptGrammar";
import { customScriptGrammar } from "#shared/customCards/script/customScriptGrammar";
import type { CustomScriptProblem } from "#shared/customCards/script/CustomScriptProblem";
import { officialScriptGrammar } from "#shared/customCards/script/officialScriptGrammar";
import { readCustomScript } from "#shared/customCards/script/readCustomScript";
import { renderCustomScriptReadback } from "#shared/customCards/script/renderCustomScriptReadback";
import { validateCustomScript } from "#shared/customCards/script/validateCustomScript";
import { compiledEffects } from "#shared/effects/data";

const sentence = "[On Play] Trade places with the moon.";
const draw = { kind: "Draw", controller: "mine", amount: 1 };

function listProblems(script: unknown): Pick<CustomScriptProblem, "code" | "path">[] {
  const validation = validateCustomScript(script);
  return validation.isValid
    ? []
    : (validation.problems as CustomScriptProblem[]).map(({ code, path }) => ({ code, path }));
}

describe("half-scripted custom cards", () => {
  it("only widens the values that the official grammar allows", () => {
    const narrowed = Object.entries(customOnlyScriptGrammar.families).flatMap(([familyName, { variants }]) =>
      Object.entries(variants).flatMap(([variantName, { keys }]) => {
        const official = officialScriptGrammar.families[familyName]?.variants[variantName]?.keys ?? {};
        const merged = customScriptGrammar.families[familyName]?.variants[variantName]?.keys ?? {};
        return Object.keys(keys).filter((key) => {
          const { number, values = [] } = official[key] ?? {};
          const allowed = merged[key];
          const keepsNumbers =
            number === undefined ||
            (allowed?.number !== undefined && allowed.number.min <= number.min && allowed.number.max >= number.max);
          return !keepsNumbers || !values.every((value) => allowed?.values?.includes(value));
        });
      }),
    );
    expect(narrowed).toEqual([]);
    expect(customScriptGrammar.families.CompiledCard?.variants[""]?.keys).toMatchObject({
      printedOnly: {},
      effects: {},
    });
  });

  it("finds no printed-only sentence on an official card", () => {
    const users = Object.entries(compiledEffects).filter(([, card]) => JSON.stringify(card).includes('"printedOnly"'));
    expect(users).toEqual([]);
  });

  it("requires a matching section before an option sentence counts as printed only", () => {
    const text = "[Main] Smile.";
    const texts = { effectText: text, optionEffectText: text };
    const main = { section: CustomTextSection.EFFECT.value, occurrence: 0, text };
    const script = { effects: [], printedOnlyClauses: [main] };
    expect(hasCustomScriptForTexts({ texts, script })).toBe(false);
    const option = { ...main, section: CustomTextSection.OPTION.value };
    expect(hasCustomScriptForTexts({ texts, script: { effects: [], printedOnlyClauses: [option] } })).toBe(true);
    expect(listProblems(script)).toEqual([]);
    expect(listProblems({ effects: [], printedOnlyClauses: [{ text, section: "other" }] }).length).toBeGreaterThan(0);
  });

  it("refuses an empty printed-only sentence", () => {
    expect(listProblems({ effects: [], printedOnly: [""] })).toEqual([
      { code: "invalid_text", path: ["printedOnly", 0] },
    ]);
  });

  it("reads a printed-only sentence back in plain words", () => {
    const validation = validateCustomScript({
      effects: [{ trigger: "OnPlay", description: sentence, actions: [draw] }],
      printedOnly: ["Smile."],
    });
    if (!validation.isValid) {
      throw new Error(JSON.stringify(validation.problems));
    }
    expect(renderCustomScriptReadback({ readback: readCustomScript(validation.script) })).toBe(
      ["[On Play]\n- Draw 1 card.", "Printed only, never runs: “Smile.”"].join("\n\n"),
    );
    const { script } = validation;
    expect(getHalfScriptedSentences({ texts: { effectText: `${sentence}\nSmile.` }, script })).toEqual({
      printedOnly: ["Smile."],
    });
    expect(getHalfScriptedSentences({ texts: { effectText: sentence }, script })).toEqual({});
  });

  it("counts an Option side that is printed only as scripted", () => {
    const texts = { optionEffectText: "[Main] Smile\nat your opponent." };
    expect(hasCustomScriptForTexts({ texts, script: { effects: [] } })).toBe(false);
    expect(
      hasCustomScriptForTexts({ texts, script: { effects: [], printedOnly: ["[Main] Smile at your opponent."] } }),
    ).toBe(true);
  });
});
