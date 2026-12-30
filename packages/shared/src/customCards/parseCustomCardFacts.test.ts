import { describe, expect, it } from "vitest";
import { allCards } from "#shared/cards/registry";
import { buildCustomCardDefinition } from "#shared/customCards/buildCustomCardDefinition";
import { customCardLimits } from "#shared/customCards/customCardLimits";
import { getDefaultAceOverflow } from "#shared/customCards/getDefaultAceOverflow";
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
const identity = {
  setId: "K7M4Q2XP",
  build: 17,
  cardNumber: 6,
  setCode: "TBR",
  isScripted: true,
  faceImageHash: "a".repeat(64),
};
const { level: _level, ...digimonWithoutLevel } = { ...digimon, evoCosts: [] };
const linkSide = { linkDp: 2000, linkRequirementText: "[Link] [Appmon] trait: Cost 1", linkEffectText: "＜Raid＞." };
const optionSide = { optionName: "Tidal Crash", optionEffectText: "[Main] Draw 2.", optionColors: ["Blue"] };

describe("accepted facts", () => {
  it("keeps the optional signature in the custom identity only", () => {
    const parsed = parseCustomCardFacts({ ...digimon, creatorName: "  Maré Azul  " });
    expect(parsed).toEqual({ ok: true, facts: { ...digimon, creatorName: "Maré Azul" } });
    if (!parsed.ok) {
      return;
    }
    const definition = buildCustomCardDefinition({ facts: parsed.facts, identity });
    expect(definition.custom).toEqual({ ...identity, creatorName: "Maré Azul" });
    expect(definition).not.toHaveProperty("creatorName");
    expect(parseCustomCardFacts({ ...digimon, creatorName: " " })).toEqual({ ok: true, facts: digimon });
  });

  it.each(["First\nLast", "x".repeat(customCardLimits.creatorNameMaxLength + 1), 123])(
    "rejects an invalid signature %s",
    (creatorName) => {
      expect(parseCustomCardFacts({ ...digimon, creatorName })).toMatchObject({
        ok: false,
        problems: [{ path: ["creatorName"] }],
      });
    },
  );

  it("returns a complete Digimon unchanged and builds its definition", () => {
    const result = parseCustomCardFacts(digimon);
    expect(result).toEqual({ ok: true, facts: digimon });
    if (!result.ok) {
      return;
    }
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

  it("prints the Option side of a Dual Card under the official definition fields", () => {
    const colors = ["Blue", "Red"];
    const result = parseCustomCardFacts({ ...digimon, ...optionSide, colors, inheritedEffectText: "" });
    expect(result).toEqual({ ok: true, facts: { ...digimon, ...optionSide, colors } });
    if (!result.ok) {
      return;
    }
    const definition = buildCustomCardDefinition({ facts: result.facts, identity });
    expect(definition).toMatchObject({
      nameEn: "Fathomon",
      kinds: ["Digimon", "Option"],
      isDualCard: true,
      dualEffect: "Tidal Crash",
      optionEffect: "[Main] Draw 2.",
      optionColorRequirements: ["Blue"],
    });
    expect(Object.keys(definition).filter((key) => key in optionSide)).toEqual([]);
  });

  it("treats empty Option fields as no Option side", () => {
    const empty = { optionName: "", optionEffectText: null, optionColors: [] };
    expect(parseCustomCardFacts({ ...digimon, ...empty })).toEqual({ ok: true, facts: digimon });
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

describe("special card types", () => {
  const build = (input: object) => {
    const result = parseCustomCardFacts(input);
    expect(result).toEqual({ ok: true, facts: input });
    return result.ok ? buildCustomCardDefinition({ facts: result.facts, identity }) : undefined;
  };

  it.each([
    [3, 1],
    [4, 2],
    [6, 10],
    [7, 5],
  ])("builds a level %i ACE with an overflow of %i", (level, overflowMemory) => {
    expect(build({ ...digimon, level, overflowMemory })).toMatchObject({ isAce: true, level, overflowMemory });
  });

  it("builds an ACE without a level", () => {
    const definition = build({ ...digimonWithoutLevel, overflowMemory: 3 });
    expect(definition).toMatchObject({ isAce: true, overflowMemory: 3 });
    expect(definition).not.toHaveProperty("level");
  });

  it("defaults the overflow of an ACE to the value of every official ACE of that level", () => {
    const aces = allCards().filter(({ isAce }) => isAce);
    expect(aces.length).toBeGreaterThan(80);
    for (const { level, overflowMemory } of aces) {
      expect(getDefaultAceOverflow(level)).toBe(overflowMemory);
    }
    expect([undefined, 2, 3, 4, 13].map(getDefaultAceOverflow)).toEqual([3, 1, 1, 2, 10]);
  });

  it.each(["Digimon", "Tamer", "Option"])("accepts three colors on a %s", (kind) => {
    const colors = ["Blue", "Red", "Green"];
    const facts = { name: "Trio", kind, colors, playCost: 3, evoCosts: [], attributes: [], types: [] };
    expect(build(kind === "Digimon" ? { ...facts, dp: 1000 } : facts)?.colors).toEqual(colors);
  });

  it.each(["Digimon", "Option"])("builds a Link %s with the official definition fields", (kind) => {
    const option = { name: "Plug", kind, colors: ["Blue"], playCost: 3, evoCosts: [], attributes: [], types: [] };
    const definition = build({ ...(kind === "Digimon" ? digimon : option), ...linkSide });
    expect(definition).toMatchObject({
      kinds: [kind],
      linkDp: 2000,
      linkRequirement: "[Link] [Appmon] trait: Cost 1",
      linkEffect: "＜Raid＞.",
    });
    expect(definition).not.toHaveProperty("linkRequirementText");
    expect(definition).not.toHaveProperty("linkEffectText");
  });

  it("accepts a security effect on a Link card", () => {
    const securityEffectText = "[Security] Activate this card's [Main] effects.";
    expect(build({ ...digimon, ...linkSide, securityEffectText })).toMatchObject({ securityEffectText, linkDp: 2000 });
  });

  it.each([1000, 7000, 10_000])("accepts a link DP of %i and no link effect", (linkDp) => {
    const { linkEffectText: _linkEffectText, ...withoutEffect } = linkSide;
    const definition = build({ ...digimon, ...withoutEffect, linkDp });
    expect(definition).toMatchObject({ linkDp });
    expect(definition).not.toHaveProperty("linkEffect");
  });

  it.each(["[Link] [A]/[B] trait: Cost 1", "[Link] [A]/[B] trait or [C] in text: Cost 1"])(
    "accepts the link requirement %s",
    (linkRequirementText) => {
      expect(parseCustomCardFacts({ ...digimon, ...linkSide, linkRequirementText })).toMatchObject({ ok: true });
    },
  );

  it("accepts the printed link requirement of every official Link card", () => {
    const requirements = allCards().flatMap(({ linkRequirement }) => linkRequirement ?? []);
    expect(requirements.length).toBeGreaterThanOrEqual(77);
    for (const linkRequirementText of requirements) {
      expect(parseCustomCardFacts({ ...digimon, ...linkSide, linkRequirementText })).toMatchObject({ ok: true });
    }
  });

  it("leaves the level key out of a Digimon and a Digi-Egg without a level", () => {
    const egg = { name: "Core", kind: "DigiEgg", colors: ["White"], evoCosts: [], attributes: [], types: [] };
    expect(build(digimonWithoutLevel)).not.toHaveProperty("level");
    expect(build(egg)).not.toHaveProperty("level");
  });

  it("lists both forms in the printed order", () => {
    const definition = build({ ...digimon, form: "God", secondForm: "Appmon" });
    expect(definition?.forms).toEqual(["God", "Appmon"]);
    expect(definition).not.toHaveProperty("secondForm");
  });

  it("raises the copy limit to the official value", () => {
    expect(build({ ...digimon, maxCountInDeck: 50 })?.maxCountInDeck).toBe(50);
  });

  it("lets a Token leave out its play cost and level, and keeps it out of decks", () => {
    const { playCost: _playCost, ...printed } = digimonWithoutLevel;
    const token = build({ ...printed, isToken: true });
    expect(token).toMatchObject({ isToken: true, playCost: -1, maxCountInDeck: 0 });
    expect(parseCustomCardFacts({ ...digimon, isToken: false })).not.toHaveProperty("facts.isToken");
  });

  it("uses a printed copy rule only as a complete line of the main effect", () => {
    const rule = "You can include up to 50 cards with this card's card number in your deck.";
    expect(build({ ...digimon, effectText: rule })?.maxCountInDeck).toBe(50);
    expect(
      build({ ...digimon, effectText: "[On Play] Draw 1.\n[Rule] " + rule.replace("50 cards", "50 copies of cards") })
        ?.maxCountInDeck,
    ).toBe(50);
    expect(build({ ...digimon, effectText: "[On Play] " + rule })?.maxCountInDeck).toBe(4);
    expect(build({ ...digimon, inheritedEffectText: rule })?.maxCountInDeck).toBe(4);
    expect(build({ ...digimon, effectText: rule.replace("50", "51") })?.maxCountInDeck).toBe(4);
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
    [{ colors: ["Red", "Blue", "Green", "Black"] }, ["colors"], "too_many"],
    [{ colors: ["Red", "Red"] }, ["colors", 1], "duplicate"],
    [{ colors: ["None"] }, ["colors", 0], "invalid_value"],
    [{ level: undefined }, ["evoCosts"], "not_applicable"],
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
    [{ overflowMemory: 0 }, ["overflowMemory"], "out_of_range"],
    [{ overflowMemory: 11 }, ["overflowMemory"], "out_of_range"],
    [{ overflowMemory: 2.5 }, ["overflowMemory"], "invalid_type"],
    [{ overflowMemory: "3" }, ["overflowMemory"], "invalid_type"],
    [{ overflowMemory: 3, ...optionSide }, ["overflowMemory"], "not_applicable"],
    [{ overflowMemory: 3, securityEffectText: "Draw 1." }, ["securityEffectText"], "not_applicable"],
    [{ secondForm: "Ultimate" }, ["secondForm"], "duplicate"],
    [{ secondForm: "Appmon", form: "" }, ["form"], "required"],
    [{ secondForm: "x".repeat(31) }, ["secondForm"], "too_long"],
    [{ isToken: "yes" }, ["isToken"], "invalid_type"],
    [{ isToken: true }, ["evoCosts"], "not_applicable"],
    [{ isToken: true, evoCosts: [], maxCountInDeck: 50 }, ["maxCountInDeck"], "not_applicable"],
    [{ maxCountInDeck: 5 }, ["maxCountInDeck"], "out_of_range"],
    [{ maxCountInDeck: 51 }, ["maxCountInDeck"], "out_of_range"],
    [{ ...optionSide, optionName: " " }, ["optionName"], "required"],
    [{ ...optionSide, optionName: "x".repeat(61) }, ["optionName"], "too_long"],
    [{ ...optionSide, optionEffectText: undefined }, ["optionEffectText"], "required"],
    [{ ...optionSide, optionEffectText: "x".repeat(1001) }, ["optionEffectText"], "too_long"],
    [{ ...optionSide, optionColors: [] }, ["optionColors"], "required"],
    [{ ...optionSide, optionColors: ["Red"] }, ["optionColors", 0], "invalid_value"],
    [
      { ...optionSide, colors: ["Red", "Blue", "Green"], optionColors: ["Red", "Blue", "Green"] },
      ["optionColors"],
      "too_many",
    ],
    [{ ...optionSide, optionColors: ["Blue", "Blue"] }, ["optionColors", 1], "duplicate"],
    [{ ...optionSide, inheritedEffectText: "Draw 1." }, ["inheritedEffectText"], "not_applicable"],
    [{ ...optionSide, securityEffectText: "Draw 1." }, ["securityEffectText"], "not_applicable"],
    [{ ...linkSide, linkDp: undefined }, ["linkDp"], "required"],
    [{ ...linkSide, linkDp: 0 }, ["linkDp"], "out_of_range"],
    [{ ...linkSide, linkDp: 11_000 }, ["linkDp"], "out_of_range"],
    [{ ...linkSide, linkDp: 1500 }, ["linkDp"], "invalid_value"],
    [{ ...linkSide, linkRequirementText: " " }, ["linkRequirementText"], "required"],
    [{ ...linkSide, linkRequirementText: "[Link] [Appmon] trait" }, ["linkRequirementText"], "invalid_value"],
    [{ ...linkSide, linkRequirementText: "[Link] Appmon: Cost 1" }, ["linkRequirementText"], "invalid_value"],
    [{ ...linkSide, linkRequirementText: "[Link] [A] [B] trait: Cost 1" }, ["linkRequirementText"], "invalid_value"],
    [{ ...linkSide, linkRequirementText: "[Link] [Cost 0] trait: Cost 9" }, ["linkRequirementText"], "invalid_value"],
    [{ ...linkSide, linkRequirementText: `[Link] [${"x".repeat(90)}]: Cost 1` }, ["linkRequirementText"], "too_long"],
    [{ ...linkSide, linkEffectText: "x".repeat(1001) }, ["linkEffectText"], "too_long"],
    [{ ...linkSide, inheritedEffectText: "Draw 1." }, ["inheritedEffectText"], "not_applicable"],
    [{ linkDp: 2000, ...optionSide }, ["linkDp"], "not_applicable"],
    [{ linkDp: 2000, overflowMemory: 3 }, ["linkDp"], "not_applicable"],
  ])("reports %j at %j as %s", (change, path, code) => {
    expect(parseCustomCardFacts({ ...digimon, ...change })).toEqual({ ok: false, problems: [{ path, code }] });
  });

  it("reports every field that a kind does not have", () => {
    const result = parseCustomCardFacts({ ...digimon, secondForm: "Hybrid", overflowMemory: 3, kind: "Option" });
    expect(result).toEqual({
      ok: false,
      problems: ["level", "dp", "overflowMemory", "evoCosts", "form", "secondForm", "attributes"].map((field) => ({
        path: [field],
        code: "not_applicable",
      })),
    });
  });

  it("reports the missing Option fields when only the Option colors are set", () => {
    expect(parseCustomCardFacts({ ...digimon, optionColors: ["Blue"] })).toEqual({
      ok: false,
      problems: ["optionName", "optionEffectText"].map((field) => ({ path: [field], code: "required" })),
    });
  });

  it("refuses an Option side on a card that is not a Digimon", () => {
    const tamer = { name: "Maren", kind: "Tamer", colors: ["Blue"], playCost: 3, ...optionSide };
    expect(parseCustomCardFacts(tamer)).toEqual({
      ok: false,
      problems: Object.keys(optionSide).map((field) => ({ path: [field], code: "not_applicable" })),
    });
  });

  it.each(["Tamer", "DigiEgg"])("refuses a link side on a %s", (kind) => {
    const facts = { name: "Maren", kind, colors: ["Blue"], ...(kind === "Tamer" && { playCost: 3 }), ...linkSide };
    expect(parseCustomCardFacts(facts)).toEqual({
      ok: false,
      problems: Object.keys(linkSide).map((field) => ({ path: [field], code: "not_applicable" })),
    });
  });

  it.each([undefined, null, "card", []])("refuses %j as a card", (input) => {
    expect(parseCustomCardFacts(input)).toEqual({ ok: false, problems: [{ path: [], code: "invalid_type" }] });
  });
});
