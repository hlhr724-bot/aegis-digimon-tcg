import { expect, it } from "vitest";
import { isOpeningHandInDeck } from "#shared/decks/openingHand/isOpeningHandInDeck";

const mainDeck = ["BT1-010", "BT1-010", "BT1-011", "BT1-012", "BT1-013"];

it("accepts a hand the deck can deal", () => {
  expect(isOpeningHandInDeck({ hand: ["BT1-010", "BT1-012", "BT1-010"], mainDeck })).toBe(true);
});

it("refuses a card the deck lacks and more copies than the deck holds", () => {
  expect(isOpeningHandInDeck({ hand: ["BT1-099"], mainDeck })).toBe(false);
  expect(isOpeningHandInDeck({ hand: ["BT1-010", "BT1-010", "BT1-010"], mainDeck })).toBe(false);
});
