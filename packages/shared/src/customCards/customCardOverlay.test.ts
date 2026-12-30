import { afterEach, expect, it } from "vitest";
import { cardImageUrls } from "#shared/cards/images";
import {
  allCardIds,
  allCards,
  getCardDefinition,
  hasCardDefinition,
  requireCardDefinition,
} from "#shared/cards/registry";
import { buildCustomCardDefinition } from "#shared/customCards/buildCustomCardDefinition";
import { registerCustomCardDefinitions } from "#shared/customCards/registerCustomCardDefinitions";
import { registerCustomCompiledCards } from "#shared/customCards/registerCustomCompiledCards";
import { releaseCustomCardDefinitions } from "#shared/customCards/releaseCustomCardDefinitions";
import { releaseCustomCompiledCards } from "#shared/customCards/releaseCustomCompiledCards";
import { getCompiledCard } from "#shared/effects/data";
import type { CompiledCard } from "#shared/effects/ir/card";
import { CardColor, CardKind } from "#shared/schema/enums";

const faceImageHash = "a".repeat(64);
const definition = buildCustomCardDefinition({
  facts: {
    name: "Rising Tide Relay",
    kind: CardKind.Option,
    colors: [CardColor.Blue],
    playCost: 4,
    evoCosts: [],
    attributes: [],
    types: ["Relay"],
  },
  identity: { setId: "K7M4Q2XP", build: 17, cardNumber: 13, setCode: "TBR", isScripted: true, faceImageHash },
});
const compiled: CompiledCard = { effects: [], coverage: "full", residual: [] };

afterEach(() => {
  releaseCustomCardDefinitions([definition.cardId]);
  releaseCustomCompiledCards([definition.cardId]);
});

it("finds a registered custom card without listing it, until it is released", () => {
  const cardsBefore = allCards();
  const idsBefore = allCardIds();
  registerCustomCardDefinitions([definition]);

  expect(getCardDefinition(definition.cardId)).toBe(definition);
  expect(requireCardDefinition(definition.cardId)).toBe(definition);
  expect(hasCardDefinition(definition.cardId)).toBe(true);
  expect(allCards()).toEqual(cardsBefore);
  expect(allCardIds()).toEqual(idsBefore);

  releaseCustomCardDefinitions([definition.cardId]);
  expect(hasCardDefinition(definition.cardId)).toBe(false);
});

it("registers and releases compiled effects without touching official ones", () => {
  registerCustomCompiledCards([{ definition, compiled }]);
  expect(getCompiledCard(definition.cardId)).toBe(compiled);
  releaseCustomCompiledCards([definition.cardId]);
  expect(getCompiledCard(definition.cardId)).toBeUndefined();

  const official = { ...definition, cardId: "BT1-010" };
  expect(() => registerCustomCardDefinitions([official])).toThrow("Not a custom card id: BT1-010");
  expect(() => registerCustomCompiledCards([{ definition: official, compiled }])).toThrow("Not a custom card id");
  expect(() => releaseCustomCompiledCards(["BT1-010"])).toThrow("Not a custom card id");
});

it("serves only the rendered face, and no url for a card that is not loaded", () => {
  expect(cardImageUrls(definition.cardId)).toEqual([]);
  registerCustomCardDefinitions([definition]);
  const urls = [`/community/custom-sets/images/${faceImageHash}`];
  expect(cardImageUrls(definition.cardId)).toEqual(urls);
  expect(cardImageUrls(definition.cardId, `${definition.cardId}_P1`)).toEqual(urls);
});
