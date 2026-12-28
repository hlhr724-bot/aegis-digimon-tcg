import { describe, expect, it } from "vitest";
import { BLUE_DECK, RED_DECK } from "#api/engine/testDecks";
import { isEligibleCommunityDeck } from "#api/community/isEligibleCommunityDeck";

describe("isEligibleCommunityDeck", () => {
  it("accepts a legal deck", () => {
    expect(isEligibleCommunityDeck({ deck: RED_DECK, format: undefined, betaAllowed: false })).toBe(true);
  });

  it("rejects a deck that breaks the deck size or copy rules", () => {
    expect(
      isEligibleCommunityDeck({
        deck: { mainDeck: BLUE_DECK.mainDeck.slice(0, 40), eggDeck: BLUE_DECK.eggDeck },
        format: undefined,
        betaAllowed: false,
      }),
    ).toBe(false);
  });

  function alysionDeckWith(cardId: string) {
    const ids = ["010", "011", "013", "016", "017", "019", "020", "022", "085", "086", "089", "090"];
    return { mainDeck: [...ids.flatMap((id) => Array<string>(4).fill(`BT1-${id}`)), cardId, cardId], eggDeck: [] };
  }

  it("keeps unreleased Alysion sets out of public Alysion decks until beta cards are allowed", () => {
    const deck = alysionDeckWith("BD06-06");
    expect(isEligibleCommunityDeck({ deck, format: "alysion", betaAllowed: false })).toBe(false);
    expect(isEligibleCommunityDeck({ deck, format: "alysion", betaAllowed: true })).toBe(true);
  });

  it.each(["BT5-010", "BD05-07"])("accepts %s in public Alysion decks", (cardId) => {
    expect(isEligibleCommunityDeck({ deck: alysionDeckWith(cardId), format: "alysion", betaAllowed: false })).toBe(
      true,
    );
  });
});
