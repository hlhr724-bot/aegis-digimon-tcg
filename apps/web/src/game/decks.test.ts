import { describe, expect, it } from "vitest";
import { formatCopyLimit } from "@aegis/shared";
import {
  activeCollectionCards,
  copyDeckPreset,
  DECKS,
  filterDeckToKnownCards,
  parseDeckList,
  removeDeck,
  type DeckListing,
} from "./decks";
import { FAMOUS_DECKS } from "./famousDecks";

describe("removeDeck", () => {
  it("drops only the matching deck and keeps order", () => {
    const [red, blue] = DECKS as [DeckListing, DeckListing];
    expect(removeDeck([red, blue], blue.id)).toEqual([red]);
    expect(removeDeck([red, blue], "unknown")).toEqual([red, blue]);
  });
});

function copyLimitViolations(deck: DeckListing): string[] {
  const counts = new Map<string, number>();
  for (const cardId of [...deck.mainDeck, ...deck.eggDeck]) {
    counts.set(cardId, (counts.get(cardId) ?? 0) + 1);
  }
  return [...counts]
    .filter(([cardId, count]) => count > formatCopyLimit(cardId, deck.format ?? "standard"))
    .map(([cardId, count]) => `${deck.id}: ${cardId} has ${count} copies`);
}

describe("active card pool deck filtering", () => {
  it("keeps EX13 and new promos visible in the collection and deck builder", () => {
    const ids = activeCollectionCards().map(({ cardId }) => cardId);
    expect(ids).toEqual(expect.arrayContaining(["EX13-001", "EX13-005", "P-245", "P-249"]));
  });
  it("silently excludes inactive cards from imported lists", () => {
    const deck = parseDeckList("2 Agumon BT1-009\n2 Active later card BT21-005");

    expect(deck.mainDeck).toEqual(["BT1-009", "BT1-009"]);
    expect(deck.skipped).toBe(0);
  });

  it("removes stored ids the registry no longer knows, cover included", () => {
    const deck: DeckListing = {
      id: "saved",
      name: "Saved deck",
      color: "Red",
      blurb: "",
      mainDeck: ["BT1-009", "ZZ-999"],
      eggDeck: ["BT1-001", "ZZ-001"],
      coverCardId: "ZZ-999",
    };

    expect(filterDeckToKnownCards(deck)).toMatchObject({
      mainDeck: ["BT1-009"],
      eggDeck: ["BT1-001"],
      coverCardId: undefined,
    });
  });
});

describe("famous deck presets", () => {
  it("GitHub #5390: available presets use the printed Olympos XII spelling", () => {
    const decks = FAMOUS_DECKS.filter((d) => d.id.includes("olympus-xii"));
    expect(decks).toHaveLength(2);
    expect(decks.map((d) => d.name)).toEqual(Array(2).fill("Olympos XII"));
  });
  it("uses only the deck archetype as the displayed name", () => {
    expect(FAMOUS_DECKS.find((deck) => deck.id === "ex2-gallantmon-eto")?.name).toBe("Gallantmon");
    expect(FAMOUS_DECKS.every((deck) => !deck.name.includes(" — "))).toBe(true);
  });

  it("keeps every selectable example and famous deck within its format's copy limits", () => {
    const violations = [...DECKS, ...FAMOUS_DECKS].flatMap(copyLimitViolations);

    expect(violations).toEqual([]);
  });

  it("gives presets broken by later restrictions their anchor set's historical format", () => {
    const imperialdramon = FAMOUS_DECKS.find((deck) => deck.id === "bt4-dgo-2021-06-26-3-imperialdramon");
    expect(imperialdramon?.format).toBe("BT4");
    expect(FAMOUS_DECKS.find((deck) => deck.id === "ex2-gallantmon-eto")?.format).toBeUndefined();
  });

  it("keeps every selectable example and famous deck structurally complete", () => {
    for (const deck of [...DECKS, ...FAMOUS_DECKS]) {
      expect({ deckId: deck.id, mainCount: deck.mainDeck.length }).toEqual({ deckId: deck.id, mainCount: 50 });
      expect(deck.eggDeck.length).toBeLessThanOrEqual(5);
    }
  });

  it("creates an editable copy with a personal unique id", () => {
    const preset: DeckListing = {
      id: "bt1-red-omnimon",
      name: "Red Aggro",
      color: "Red",
      blurb: "Preset",
      mainDeck: ["BT1-009"],
      eggDeck: ["BT1-001"],
    };

    const copy = copyDeckPreset(preset, [{ ...preset, id: "copy-bt1-red-omnimon" }], "Red Aggro (copy)");

    expect(copy).toMatchObject({ id: "copy-bt1-red-omnimon-2", name: "Red Aggro (copy)" });
    expect(copy.mainDeck).not.toBe(preset.mainDeck);
    expect(copy.eggDeck).not.toBe(preset.eggDeck);
  });
});

describe("artwork alignment", () => {
  it("filters stale cards and their aligned printing together", () => {
    const deck: DeckListing = {
      id: "art",
      name: "Art",
      color: "Red",
      blurb: "",
      mainDeck: ["ZZ-999", "BT1-010"],
      eggDeck: [],
      mainDeckArts: ["ZZ-999", "BT1-010"],
    };
    expect(filterDeckToKnownCards(deck)).toMatchObject({ mainDeck: ["BT1-010"], mainDeckArts: ["BT1-010"] });
  });
  it("copies artwork arrays independently from a preset", () => {
    const preset = { ...DECKS[0]!, mainDeckArts: ["BT1-009"] };
    const copy = copyDeckPreset(preset, [], "Copy");
    copy.mainDeckArts!.push("BT1-010");
    expect(preset.mainDeckArts).toEqual(["BT1-009"]);
  });
});
