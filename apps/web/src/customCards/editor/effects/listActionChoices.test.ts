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
