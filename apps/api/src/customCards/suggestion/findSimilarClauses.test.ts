import { beforeAll, expect, it, vi } from "vitest";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { validateCustomScriptText } from "@aegis/shared/customCards/script/validateCustomScriptText";
import { findSimilarClauses } from "#api/customCards/suggestion/findSimilarClauses";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

const text = "[When Digivolving] Delete 1 of your opponent's Digimon with the highest DP and a level of 4 or less.";
const labels = ["When Digivolving"];
let index: SuggestionIndex;

beforeAll(async () => {
  index = await getSuggestionIndex();
});

it("sends a valid script, placed in the section of the sentence, with similar official wordings", () => {
  const similar = findSimilarClauses({ index, section: CustomTextSection.INHERITED.value, text, labels });
  const scripts = similar.flatMap(({ script }) => (script === undefined ? [] : [validateCustomScriptText(script)]));
  expect(similar.length).toBeLessThanOrEqual(3);
  expect(scripts.length).toBeGreaterThan(0);
  for (const script of scripts) {
    expect(script).toMatchObject({ isValid: true, script: { effects: [{ isInherited: true }] } });
  }
});

it("sends no script when the caller does not name a section", () => {
  const similar = findSimilarClauses({ index, text, labels });
  expect(similar.length).toBeGreaterThan(0);
  expect(similar.every((entry) => !("script" in entry))).toBe(true);
});
