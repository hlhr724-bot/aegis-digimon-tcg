import { afterEach, describe, expect, it } from "vitest";
import { nameIncludesToken } from "#shared/cards/effectiveNames";
import { buildCustomCardDefinition } from "#shared/customCards/buildCustomCardDefinition";
import { readNameExclusions } from "#shared/customCards/readNameExclusions";
import { registerCustomCardDefinitions } from "#shared/customCards/registerCustomCardDefinitions";
import { releaseCustomCardDefinitions } from "#shared/customCards/releaseCustomCardDefinitions";
import { CardColor, CardKind } from "#shared/schema/enums";

const registered: string[] = [];

function registerCard({ name, effectText, cardNumber }: { name: string; effectText?: string; cardNumber: number }) {
  const definition = buildCustomCardDefinition({
    facts: {
      name,
      effectText,
      kind: CardKind.Digimon,
      colors: [CardColor.Red],
      evoCosts: [],
      attributes: [],
      types: [],
    },
    identity: {
      setId: "K7M4Q2XP",
      build: 17,
      cardNumber,
      setCode: "TBR",
      isScripted: false,
      faceImageHash: "a".repeat(64),
    },
  });
  registered.push(definition.cardId);
  registerCustomCardDefinitions([definition]);
}

afterEach(() => releaseCustomCardDefinitions(registered.splice(0)));

describe("names that a rule line excludes", () => {
  it.each([
    ["[Rule] Name: Not treated as including [Tide].", ["Tide"]],
    ["(Rule) Name: Not treated as including [Tide], [Reef], and [Salt].", ["Tide", "Reef", "Salt"]],
    ["[Rule] Name: Also treated as [Tide].", []],
  ])("reads %s", (text, names) => {
    expect(readNameExclusions(text)).toEqual(names);
  });

  it("applies only while the custom card is registered", () => {
    expect(nameIncludesToken("Tidemon", "Tide")).toBe(true);
    registerCard({ name: "Tidemon", effectText: "[Rule] Name: Not treated as including [Tide].", cardNumber: 1 });
    expect(nameIncludesToken("Tidemon", "Tide")).toBe(false);
    expect(nameIncludesToken("Tideling", "Tide")).toBe(true);
    releaseCustomCardDefinitions(registered.splice(0));
    expect(nameIncludesToken("Tidemon", "Tide")).toBe(true);
  });

  it("never changes an official card or another custom card of the same name", () => {
    registerCard({ name: "Agumon", effectText: "[Rule] Name: Not treated as including [Agu].", cardNumber: 1 });
    expect(nameIncludesToken("Agumon", "Agumon")).toBe(true);
    registerCard({ name: "Tidemon", effectText: "[Rule] Name: Not treated as including [Tide].", cardNumber: 2 });
    registerCard({ name: "Tidemon", cardNumber: 3 });
    expect(nameIncludesToken("Tidemon", "Tide")).toBe(true);
  });
});
