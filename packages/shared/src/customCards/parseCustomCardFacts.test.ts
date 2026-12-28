import { describe, expect, it } from "vitest";
import { buildCustomCardDefinition } from "#shared/customCards/buildCustomCardDefinition";
import { parseCustomCardFacts } from "#shared/customCards/parseCustomCardFacts";

const digimon = {
  name: "Fathomon",
  kind: "Digimon",
  colors: ["Blue"],
  level: 5,
  playCost: 7,
  dp: 7000,
  evoCosts: [{ color: "Blue", level: 4, memoryCost: 3 }],
  form: "Ultimate",
  attributes: ["Vaccine"],
  types: ["Aquabeast", "Relay"],
  effectText: "[On Play] Draw 1.",
};

describe("accepted facts", () => {
  it("returns a complete Digimon unchanged and builds its definition", () => {
    const result = parseCustomCardFacts(digimon);
    expect(result).toEqual({ ok: true, facts: digimon });
    if (!result.ok) {
      return;
    }
    const identity = {
      setId: "K7M4Q2XP",
      build: 17,
      cardNumber: 6,
      setCode: "TBR",
      isScripted: true,
      faceImageHash: "a".repeat(64),
    };
    expect(buildCustomCardDefinition({ facts: result.facts, identity })).toEqual({
      cardId: "CCK7M4Q2XPB17-006",
      set: "CCK7M4Q2XPB17",
      nameEn: "Fathomon",
      kinds: ["Digimon"],
      colors: ["Blue"],
      level: 5,
      playCost: 7,
      dp: 7000,
      evoCosts: digimon.evoCosts,
      forms: ["Ultimate"],
      attributes: ["Vaccine"],
      types: ["Aquabeast", "Relay"],
      effectText: "[On Play] Draw 1.",
      maxCountInDeck: 4,
      custom: identity,
    });
  });

  it("treats null and empty fields as absent, trims text and keeps line breaks", () => {
    expect(
      parseCustomCardFacts({
        name: "  Maren  ",
        kind: "Tamer",
        colors: ["Blue", "Red"],
        level: null,
        playCost: 3,
        dp: null,
        evoCosts: [],
        form: "",
        rarity: "SR",
        effectText: "First.\r\nSecond.",
        securityEffectText: "",
      }),
    ).toEqual({
      ok: true,
      facts: {
        name: "Maren",
        kind: "Tamer",
        colors: ["Blue", "Red"],
        playCost: 3,
        evoCosts: [],
        attributes: [],
        types: [],
        effectText: "First.\nSecond.",
        rarity: "SR",
      },
    });
  });

  it("accepts a Digi-Egg without costs or DP", () => {
    expect(parseCustomCardFacts({ name: "Blipmon", kind: "DigiEgg", colors: ["Blue"], level: 2 }).ok).toBe(true);
  });
});

describe("rejected facts", () => {
  it.each([
    [{ name: " " }, ["name"], "required"],
    [{ name: "x".repeat(61) }, ["name"], "too_long"],
    [{ name: "two\nlines" }, ["name"], "invalid_characters"],
    [{ effectText: "hidden\u202etext" }, ["effectText"], "invalid_characters"],
    [{ kind: "constructor" }, ["kind"], "invalid_value"],
    [{ colors: [] }, ["colors"], "required"],
    [{ colors: ["Red", "Blue", "Green"] }, ["colors"], "too_many"],
    [{ colors: ["Red", "Red"] }, ["colors", 1], "duplicate"],
    [{ colors: ["None"] }, ["colors", 0], "invalid_value"],
    [{ level: undefined }, ["level"], "required"],
    [{ level: 2 }, ["level"], "out_of_range"],
    [{ playCost: "7" }, ["playCost"], "invalid_type"],
    [{ dp: Number.NaN }, ["dp"], "invalid_type"],
    [{ dp: 7500 }, ["dp"], "invalid_value"],
    [{ dp: 21_000 }, ["dp"], "out_of_range"],
    [{ evoCosts: [{ color: "Blue", level: 4 }] }, ["evoCosts", 0, "memoryCost"], "required"],
    [{ evoCosts: [...digimon.evoCosts, ...digimon.evoCosts] }, ["evoCosts", 1], "duplicate"],
    [{ evoCosts: [null] }, ["evoCosts", 0], "invalid_type"],
    [{ types: ["Relay", ""] }, ["types", 1], "required"],
    [{ types: Array<string>(9).fill("Relay") }, ["types"], "too_many"],
    [{ rarity: "P" }, ["rarity"], "invalid_value"],
    [{ overflowMemory: 3 }, ["overflowMemory"], "unknown_field"],
  ])("reports %j at %j as %s", (change, path, code) => {
    expect(parseCustomCardFacts({ ...digimon, ...change })).toEqual({ ok: false, problems: [{ path, code }] });
  });

  it("reports every field that a kind does not have", () => {
    const result = parseCustomCardFacts({ ...digimon, kind: "Option" });
    expect(result).toEqual({
      ok: false,
      problems: ["level", "dp", "evoCosts", "form", "attributes"].map((field) => ({
        path: [field],
        code: "not_applicable",
      })),
    });
  });

  it.each([undefined, null, "card", []])("refuses %j as a card", (input) => {
    expect(parseCustomCardFacts(input)).toEqual({ ok: false, problems: [{ path: [], code: "invalid_type" }] });
  });
});
