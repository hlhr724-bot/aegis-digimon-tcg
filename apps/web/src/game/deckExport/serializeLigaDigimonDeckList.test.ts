import { describe, expect, it } from "vitest";
import { serializeLigaDigimonDeckList } from "@/game/deckExport/serializeLigaDigimonDeckList";

describe("Liga Digimon deck list export", () => {
  it("writes one line per card with quantity, English name and card number", () => {
    expect(serializeLigaDigimonDeckList({ mainDeck: ["BT12-038", "BT12-038"], eggDeck: [] })).toBe(
      "2 GeoGreymon (BT12-038)",
    );
  });

  it("lists Digi-Eggs first and tells apart cards that share a name", () => {
    expect(serializeLigaDigimonDeckList({ mainDeck: ["BT2-043", "BT1-010", "BT1-010"], eggDeck: ["BT12-003"] })).toBe(
      "1 Koromon (BT12-003)\n2 Agumon (BT1-010)\n1 Agumon (BT2-043)",
    );
  });
});
