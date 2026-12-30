import { customScriptReadbackMessages } from "@aegis/shared/customCards/script/customScriptReadbackMessages";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import { expect, it } from "vitest";
import { listActionChoices } from "@/customCards/editor/effects/listActionChoices";

const choices = listActionChoices({ messages: customScriptReadbackMessages, t: (key) => key });

it("offers only actions that Aegis can run, most used first", () => {
  const refused = choices.filter(
    ({ action }) => !validateCustomScript({ effects: [{ trigger: "Main", actions: [action] }] }).isValid,
  );
  expect(refused.map(({ value }) => value)).toEqual([]);
  expect(choices.slice(0, 2).map(({ note }) => note)).toEqual(["Draw 1 card", "Delete 1 of your opponent's Digimon"]);
});

it("names every action in plain words", () => {
  const isPlainName = ({ value, label }: { value: string; label: string }) =>
    label.startsWith("customCards.editor.actionName.") ||
    (label !== value && !/[a-z][A-Z]/.test(label.replace("DigiXros", "")));
  expect(choices.filter((choice) => !isPlainName(choice)).map(({ value }) => value)).toEqual([]);
});

it("offers the keywords and Tokens of the set only when it has them", () => {
  const rules = { keywordNames: ["Berserk"], tokenNames: ["Sparkling"] };
  const setActions = ["PlayCustomToken", "GainCustomKeyword"];
  const offered = listActionChoices({ messages: customScriptReadbackMessages, t: (key) => key, rules }).filter(
    ({ value }) => setActions.includes(value),
  );
  expect(offered.map(({ value }) => value)).toEqual(setActions);
  for (const { action, note } of offered) {
    expect(note).toMatch(/Berserk|Sparkling/);
    expect(validateCustomScript({ effects: [{ trigger: "Main", actions: [action] }] }, rules).isValid).toBe(true);
  }
  expect(choices.filter(({ value }) => setActions.includes(value))).toEqual([]);
});
