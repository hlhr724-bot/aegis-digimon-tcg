import { expect, it } from "vitest";
import type { CustomCardFacts } from "#shared/customCards/CustomCardFacts";
import { isScriptedCustomCard } from "#shared/customCards/isScriptedCustomCard";
import { CardColor, CardKind } from "#shared/schema/enums";

const digimon: CustomCardFacts = {
  name: "Fathomon",
  kind: CardKind.Digimon,
  colors: [CardColor.Blue],
  evoCosts: [],
  attributes: [],
  types: [],
};
const dual: CustomCardFacts = {
  ...digimon,
  optionName: "Tidal Crash",
  optionEffectText: "[Main] Draw 1.",
  optionColors: [CardColor.Blue],
};
const formatScript = (trigger: string) => JSON.stringify({ effects: [{ trigger, actions: [] }] });

it.each([
  ["a card without text and without a script", digimon, null, true],
  ["a card with text and without a script", { ...digimon, effectText: "[On Play] Draw 1." }, null, false],
  ["a card with a script", { ...digimon, effectText: "[On Play] Draw 1." }, formatScript("OnPlay"), true],
  ["a Dual Card without a script", dual, null, false],
  ["a Dual Card whose script leaves out the Option side", dual, formatScript("OnPlay"), false],
  ["a Dual Card whose script has a Main effect", dual, formatScript("Main"), true],
])("reads %s", (_, facts, script, isScripted) => {
  expect(isScriptedCustomCard({ facts, script, scriptProblems: [] })).toBe(isScripted);
});
