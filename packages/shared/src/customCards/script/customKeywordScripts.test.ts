import { describe, expect, it } from "vitest";
import type { CustomScriptValidation } from "#shared/customCards/script/CustomScriptValidation";
import type { AuthorScript } from "#shared/customCards/script/getAuthorScript";
import { readCustomScript } from "#shared/customCards/script/readCustomScript";
import { renderCustomScriptReadback } from "#shared/customCards/script/renderCustomScriptReadback";
import { validateCustomScript } from "#shared/customCards/script/validateCustomScript";
import { validateCustomScriptText } from "#shared/customCards/script/validateCustomScriptText";

const keywordNames = ["Berserk", "Last Stand"];
const draw = { kind: "Draw", controller: "mine", amount: 1 };
const thisDigimon = { filter: { isSelfRef: true }, isSelf: true, count: 1 };
const printed = { trigger: "Static", customKeywords: ["Berserk"], actions: [] };
const gained = {
  kind: "GainCustomKeyword",
  customKeyword: "Last Stand",
  target: { filter: { controller: "mine", kind: ["Digimon"], excludeCustomKeywords: ["Last Stand"] }, count: 1 },
  duration: "forTheTurn",
};

function listProblems(validation: CustomScriptValidation) {
  return validation.isValid ? [] : validation.problems.map(({ code, path, suggestion }) => [code, path, suggestion]);
}

describe("custom keywords in card scripts", () => {
  it("accepts printed, gained, filtered and checked keywords of the set", () => {
    const script = {
      effects: [
        printed,
        { ...printed, isInherited: true },
        { trigger: "OnPlay", condition: { kind: "selfHasCustomKeyword", customKeyword: "Berserk" }, actions: [gained] },
      ],
    };
    expect(validateCustomScript(script, { keywordNames })).toMatchObject({ isValid: true });
  });

  it("points at a keyword the set does not have", () => {
    const script = { effects: [{ ...printed, customKeywords: ["Berserc"] }] };
    expect(listProblems(validateCustomScript(script, { keywordNames }))).toEqual([
      ["unknown_reference", ["effects", 0, "customKeywords", 0], "Berserk"],
    ]);
    expect(validateCustomScript(script).isValid).toBe(true);
  });

  it.each([
    ["a one-time trigger", { trigger: "OnPlay" }],
    ["the security stack", { isSecurity: true }],
    ["the hand", { isFromHand: true }],
  ])("refuses a printed keyword on %s", (_description, change) => {
    const script = { effects: [{ ...printed, ...change }] };
    expect(listProblems(validateCustomScript(script, { keywordNames }))).toContainEqual([
      "unsupported_combination",
      ["effects", 0, "customKeywords"],
      undefined,
    ]);
  });

  it("reads custom keywords back like official ones", () => {
    const script = { effects: [printed, { trigger: "OnPlay", actions: [gained] }] };
    const text = renderCustomScriptReadback({ readback: readCustomScript(script as unknown as AuthorScript) });
    expect(text).toContain("Has <Berserk>");
    expect(text).toContain("1 of your Digimon without <Last Stand> gains <Last Stand> for the turn.");
  });
});

describe("scripts of a custom keyword", () => {
  it("accepts effects that work in the battle area", () => {
    const script = {
      effects: [
        { trigger: "WhenAttacking", frequency: "OncePerTurn", actions: [draw] },
        {
          trigger: "Static",
          actions: [
            { kind: "GainKeyword", target: thisDigimon, keyword: { keyword: "Blocker" }, duration: "permanent" },
          ],
        },
      ],
    };
    expect(validateCustomScript(script, { isKeywordBody: true })).toMatchObject({ isValid: true });
  });

  it.each([
    ["a security effect", { trigger: "Security", actions: [draw] }, ["trigger"]],
    ["an inherited effect", { trigger: "OnPlay", isInherited: true, actions: [draw] }, ["isInherited"]],
    ["a printed keyword", { trigger: "Static", keywords: [{ keyword: "Rush" }], actions: [] }, ["keywords"]],
  ])("refuses %s", (_description, effect, path) => {
    expect(listProblems(validateCustomScript({ effects: [effect] }, { isKeywordBody: true }))).toEqual([
      ["unsupported_combination", ["effects", 0, ...path], undefined],
    ]);
  });

  it("refuses another custom keyword and reports its line", () => {
    const text = JSON.stringify({ effects: [{ trigger: "OnPlay", actions: [gained] }] }, null, 2);
    const validation = validateCustomScriptText(text, { isKeywordBody: true });
    expect(validation).toMatchObject({ isValid: false, problems: [{ code: "unknown_reference" }, {}] });
    expect(validation.isValid ? undefined : validation.problems[0]?.line).toBeGreaterThan(1);
  });

  it("refuses card requirements", () => {
    const script = { effects: [], digivolutionRequirement: [{ level: 3, cost: 2 }] };
    expect(validateCustomScript(script, { isKeywordBody: true }).isValid).toBe(false);
  });
});
