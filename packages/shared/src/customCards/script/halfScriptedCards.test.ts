import { describe, expect, it } from "vitest";
import { getHalfScriptedSentences } from "#shared/customCards/getHalfScriptedSentences";
import { hasCustomScriptForTexts } from "#shared/customCards/hasCustomScriptForTexts";
import { byHandTriggers } from "#shared/customCards/script/byHandTriggers";
import { customOnlyScriptGrammar } from "#shared/customCards/script/customOnlyScriptGrammar";
import { customScriptGrammar } from "#shared/customCards/script/customScriptGrammar";
import type { CustomScriptProblem } from "#shared/customCards/script/CustomScriptProblem";
import { listCustomScriptTriggers } from "#shared/customCards/script/listCustomScriptTriggers";
import { officialScriptGrammar } from "#shared/customCards/script/officialScriptGrammar";
import { readCustomScript } from "#shared/customCards/script/readCustomScript";
import { renderCustomScriptReadback } from "#shared/customCards/script/renderCustomScriptReadback";
import { validateCustomScript } from "#shared/customCards/script/validateCustomScript";
import { compiledEffects } from "#shared/effects/data";

const sentence = "[On Play] Trade places with the moon.";
const byHand = { kind: "ResolveByHand" };
const draw = { kind: "Draw", controller: "mine", amount: 1 };

function listProblems(script: unknown): Pick<CustomScriptProblem, "code" | "path">[] {
  const validation = validateCustomScript(script);
  return validation.isValid
    ? []
    : (validation.problems as CustomScriptProblem[]).map(({ code, path }) => ({ code, path }));
}

function buildEffect(effect: object = {}) {
  return { effects: [{ trigger: "OnPlay", description: sentence, actions: [byHand], ...effect }] };
}

describe("half-scripted custom cards", () => {
  it("keeps every custom-only kind and key out of the official grammar", () => {
    const shared = Object.entries(customOnlyScriptGrammar.families).flatMap(([familyName, { variants }]) =>
      Object.entries(variants).flatMap(([variantName, { keys }]) => {
        const official = officialScriptGrammar.families[familyName]?.variants[variantName];
        return Object.keys(keys).filter((key) => official?.keys[key] !== undefined);
      }),
    );
    expect(shared).toEqual([]);
    expect(customScriptGrammar.families.Action?.variants).toHaveProperty("ResolveByHand");
    expect(customScriptGrammar.families.CompiledCard?.variants[""]?.keys).toMatchObject({
      printedOnly: {},
      effects: {},
    });
  });

  it("finds neither mode on an official card", () => {
    const users = Object.entries(compiledEffects).filter(([, card]) =>
      /"ResolveByHand"|"printedOnly"/.test(JSON.stringify(card)),
    );
    expect(users).toEqual([]);
  });

  it.each(byHandTriggers)("accepts a sentence resolved by hand under %s", (trigger) => {
    expect(listProblems(buildEffect({ trigger }))).toEqual([]);
  });

  it.each(listCustomScriptTriggers().filter((trigger) => !byHandTriggers.includes(trigger)))(
    "refuses a sentence resolved by hand under %s",
    (trigger) => {
      expect(listProblems(buildEffect({ trigger }))).toEqual([
        { code: "unknown_value", path: ["effects", 0, "trigger"] },
      ]);
    },
  );

  it("refuses a sentence resolved by hand next to, or inside, another action", () => {
    expect(listProblems(buildEffect({ actions: [byHand, draw] }))).toEqual([
      { code: "unsupported_combination", path: ["effects", 0, "actions", 0] },
    ]);
    const watcher = {
      kind: "SubTrigger",
      event: "whenPlayed",
      sourceFilter: { controller: "mine" },
      actions: [byHand],
    };
    expect(listProblems(buildEffect({ actions: [watcher] }))).toEqual([
      { code: "unsupported_combination", path: ["effects", 0, "actions", 0, "actions", 0] },
    ]);
  });

  it("refuses a sentence resolved by hand without its printed text", () => {
    expect(listProblems({ effects: [{ trigger: "OnPlay", actions: [byHand] }] })).toEqual([
      { code: "missing_key", path: ["effects", 0] },
    ]);
  });

  it("refuses an empty printed-only sentence", () => {
    expect(listProblems({ effects: [], printedOnly: [""] })).toEqual([
      { code: "invalid_text", path: ["printedOnly", 0] },
    ]);
  });

  it("reads both modes back in plain words", () => {
    const validation = validateCustomScript({ ...buildEffect(), printedOnly: ["Smile."] });
    if (!validation.isValid) {
      throw new Error(JSON.stringify(validation.problems));
    }
    expect(renderCustomScriptReadback({ readback: readCustomScript(validation.script) })).toBe(
      ["When this card is played\n- You resolve this sentence by hand.", "Printed only, never runs: “Smile.”"].join(
        "\n\n",
      ),
    );
    const { script } = validation;
    expect(getHalfScriptedSentences({ texts: { effectText: `${sentence}\nSmile.` }, script })).toEqual({
      byHand: [sentence],
      printedOnly: ["Smile."],
    });
    expect(getHalfScriptedSentences({ texts: { effectText: sentence }, script })).toEqual({ byHand: [sentence] });
  });

  it("counts an Option side that is printed only as scripted", () => {
    const texts = { optionEffectText: "[Main] Smile\nat your opponent." };
    expect(hasCustomScriptForTexts({ texts, script: { effects: [] } })).toBe(false);
    expect(
      hasCustomScriptForTexts({ texts, script: { effects: [], printedOnly: ["[Main] Smile at your opponent."] } }),
    ).toBe(true);
  });
});
