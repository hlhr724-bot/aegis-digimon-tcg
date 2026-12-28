import { describe, expect, it } from "vitest";
import { buildStoryOpponentPermanent } from "#api/story/buildStoryOpponentPermanent";
import { piximonStoryDeck } from "#api/story/decks/piximonStoryDeck";

const cards = piximonStoryDeck.main.flatMap(([card, count]) => Array.from({ length: count }, () => card));

describe("buildStoryOpponentPermanent", () => {
  it("starts with a Digimon from the featured Digimon's line when the featured one is a higher level", () => {
    const built = buildStoryOpponentPermanent({ cards, level: 4, opponent: "Piximon" });

    expect(built?.permanent).toEqual({ card: "EX9-038", under: ["EX9-035"] });
  });

  it("starts with the featured Digimon when its level is allowed", () => {
    const built = buildStoryOpponentPermanent({ cards, level: 5, opponent: "Piximon" });

    expect(built?.permanent.card).toBe("BT14-050");
  });
});
