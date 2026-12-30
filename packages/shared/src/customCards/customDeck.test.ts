import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { allCardIds } from "#shared/cards/registry";
import { buildCustomCardDefinition } from "#shared/customCards/buildCustomCardDefinition";
import { formatCustomDeckEntry } from "#shared/customCards/formatCustomDeckEntry";
import { getCustomDeckStatus } from "#shared/customCards/getCustomDeckStatus";
import { parseCustomDeckEntry } from "#shared/customCards/parseCustomDeckEntry";
import { registerCustomCardDefinitions } from "#shared/customCards/registerCustomCardDefinitions";
import { releaseCustomCardDefinitions } from "#shared/customCards/releaseCustomCardDefinitions";
import { resolveCustomDeck } from "#shared/customCards/resolveCustomDeck";
import { formatCardViolation, formatRestrictionLabel, type DeckFormat } from "#shared/deckFormat";
import { deckLegality } from "#shared/decks/legality";
import { CardColor, CardKind } from "#shared/schema/enums";
import { validateSealedDeckShape } from "#shared/sealed/validateSealedDeckShape";

const customBuild = { setId: "K7M4Q2XP", build: 17 };
const manualNumber = 13;
const raisedLimitNumber = 12;
const cardNumbers = new Set(Array.from({ length: manualNumber }, (_, index) => index + 1));
const definitions = [...cardNumbers].map((cardNumber) =>
  buildCustomCardDefinition({
    facts: {
      name: `Option ${cardNumber}`,
      kind: CardKind.Option,
      colors: [CardColor.Blue],
      playCost: 1,
      evoCosts: [],
      attributes: [],
      types: [],
      ...(cardNumber === raisedLimitNumber && { maxCountInDeck: 50 }),
    },
    identity: {
      ...customBuild,
      cardNumber,
      setCode: "TBR",
      isScripted: cardNumber !== manualNumber,
      faceImageHash: "a".repeat(64),
    },
  }),
);
const customId = definitions[0]!.cardId;
const fourOf = (cardNumber: number) => Array<string>(4).fill(formatCustomDeckEntry(cardNumber));
const scriptedDeck = {
  mainDeck: [...Array.from({ length: 12 }, (_, index) => fourOf(index + 1)).flat(), "BT1-010", "BT1-010"],
  eggDeck: ["BT1-001"],
};
const resolve = (deck: typeof scriptedDeck) => resolveCustomDeck({ deck, customBuild, cardNumbers });

beforeAll(() => registerCustomCardDefinitions(definitions));
afterAll(() => releaseCustomCardDefinitions(definitions.map((definition) => definition.cardId)));

describe("custom cards in deck legality", () => {
  it.each<DeckFormat>(["standard", "unlimited", "pauper", "BT13", "alysion"])(
    "are rejected by default in %s",
    (format) => {
      expect(formatCardViolation(customId, format)).toContain("custom card");
      expect(formatRestrictionLabel(customId, format)).toBe("OUTSIDE FORMAT");
      const legality = deckLegality(resolve(scriptedDeck), { format });
      expect(legality.legal).toBe(false);
      expect(legality.formatViolations.some((violation) => violation.includes(customId))).toBe(true);
    },
  );

  it("are accepted only from the exact build that the caller allows", () => {
    const deck = resolve(scriptedDeck);
    expect(deckLegality(deck, { customBuild }).legal).toBe(true);
    expect(deckLegality(deck, { customBuild: { ...customBuild, build: 16 } }).legal).toBe(false);
    expect(deckLegality(deck, { customBuild: { ...customBuild, setId: "AAAAAAAA" } }).legal).toBe(false);
    expect(formatRestrictionLabel(customId, "standard", customBuild)).toBeUndefined();
  });

  it("obey the four copy limit", () => {
    const deck = resolve({ ...scriptedDeck, mainDeck: [...fourOf(1), ...scriptedDeck.mainDeck.slice(0, 46)] });
    expect(deckLegality(deck, { customBuild })).toMatchObject({ legal: false, banViolations: [[customId, 8]] });
  });

  it("obey a raised copy limit only on the card that has it", () => {
    const raised = Array<string>(45).fill(formatCustomDeckEntry(raisedLimitNumber));
    const five = (cardNumber: number) => [...fourOf(cardNumber), formatCustomDeckEntry(cardNumber)];
    const deck = resolve({ ...scriptedDeck, mainDeck: [...raised, ...five(1)] });
    expect(deckLegality(deck, { customBuild })).toMatchObject({ legal: false, banViolations: [[customId, 5]] });
    const legalDeck = resolve({ ...scriptedDeck, mainDeck: [...raised, ...raised.slice(0, 5)] });
    expect(getCustomDeckStatus({ deck: legalDeck, customBuild })).toMatchObject({
      legality: { legal: true },
      playModes: ["queue", "bot", "private_automatic", "private_manual"],
    });
  });

  it("are rejected in a sealed deck", () => {
    expect(validateSealedDeckShape({ mainDeck: Array<string>(40).fill(customId), eggDeck: [] }).ok).toBe(false);
  });
});

describe("custom deck entries", () => {
  it("round trip card numbers and accept every official id shape", () => {
    expect(formatCustomDeckEntry(6)).toBe("#006");
    expect(parseCustomDeckEntry("#006")).toEqual({ cardNumber: 6 });
    const officialIds = allCardIds().filter((cardId) => !cardId.startsWith("TOKEN-"));
    expect(officialIds.filter((cardId) => parseCustomDeckEntry(cardId) === undefined)).toEqual([]);
  });

  it.each(["#6", "#000", customId, "", null])("refuse %j", (entry) => {
    expect(parseCustomDeckEntry(entry)).toBeUndefined();
  });

  it("resolve to one build and report numbers it no longer has", () => {
    const deck = { mainDeck: ["#001", "BT1-010", "#020", "#014", "#020"], eggDeck: ["BT1-001"] };
    expect(resolve(deck)).toEqual({
      mainDeck: [customId, "BT1-010"],
      eggDeck: ["BT1-001"],
      missingCardNumbers: [14, 20],
    });
  });
});

describe("custom deck status", () => {
  it("allows every mode for a legal deck of official and Scripted cards", () => {
    expect(getCustomDeckStatus({ deck: resolve(scriptedDeck), customBuild })).toMatchObject({
      counts: { official: 3, scripted: 48, manual: 0 },
      playModes: ["queue", "bot", "private_automatic", "private_manual"],
    });
  });

  it("allows only the manual table when a card is Manual", () => {
    const mainDeck = [...scriptedDeck.mainDeck.slice(0, 49), formatCustomDeckEntry(manualNumber)];
    expect(getCustomDeckStatus({ deck: resolve({ ...scriptedDeck, mainDeck }), customBuild })).toMatchObject({
      counts: { official: 2, scripted: 48, manual: 1 },
      playModes: ["private_manual"],
    });
  });

  it("blocks play and names the problem for misplaced and missing cards", () => {
    const misplaced = { mainDeck: [...scriptedDeck.mainDeck.slice(0, 49), "BT1-001"], eggDeck: ["#001"] };
    expect(getCustomDeckStatus({ deck: resolve(misplaced), customBuild })).toMatchObject({
      misplacedCards: ["BT1-001", customId],
      playModes: [],
    });
    const missing = { ...scriptedDeck, eggDeck: ["#020"] };
    expect(getCustomDeckStatus({ deck: resolve(missing), customBuild })).toMatchObject({
      legality: { legal: true },
      missingCardNumbers: [20],
      playModes: [],
    });
  });
});
