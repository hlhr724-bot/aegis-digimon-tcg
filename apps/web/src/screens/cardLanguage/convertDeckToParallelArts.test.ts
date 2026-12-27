import { describe, expect, it } from "vitest";
import { createBlankDeck } from "@/game/decks";
import { convertDeckToParallelArts } from "@/screens/cardLanguage/convertDeckToParallelArts";

const deck = createBlankDeck([], "Red", "Aggro");

describe("convertDeckToParallelArts", () => {
  it("uses the first parallel art in each copy's region and keeps chosen parallels", () => {
    const result = convertDeckToParallelArts({
      ...deck,
      mainDeck: ["BT1-010", "BT1-010", "BT1-010"],
      mainDeckArts: ["BT1-010", "BT1-010-J", "BT1-010_P2-K"],
      eggDeck: ["BT10-003"],
    });
    expect(result.deck.mainDeckArts).toEqual(["BT1-010_P1", "BT1-010_P1-J", "BT1-010_P2-K"]);
    expect(result.deck.eggDeckArts).toEqual(["BT10-003_P1"]);
    expect(result.unavailable).toBe(0);
  });

  it("keeps and counts copies without a parallel art, ignoring pre-release stamps", () => {
    const result = convertDeckToParallelArts({ ...deck, mainDeck: ["BT10-001", "BT1-001", "BT1-001"] });
    expect(result.deck.mainDeckArts).toEqual(["BT10-001", "BT1-001", "BT1-001"]);
    expect(result.unavailable).toBe(3);
  });
});
