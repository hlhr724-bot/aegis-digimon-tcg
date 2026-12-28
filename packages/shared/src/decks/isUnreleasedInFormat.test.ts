import { describe, expect, it } from "vitest";
import { getCardDefinition } from "#shared/cards/registry";
import { isUnreleasedInFormat } from "#shared/decks/isUnreleasedInFormat";

function card(cardId: string) {
  const definition = getCardDefinition(cardId);
  if (!definition) throw new Error(`missing ${cardId}`);
  return definition;
}

describe("isUnreleasedInFormat", () => {
  it("treats Story Decks the app already released as released only in Alysion", () => {
    expect(isUnreleasedInFormat(card("SD01-02"), "alysion", "2026-11-30")).toBe(false);
    expect(isUnreleasedInFormat(card("SD01-02"), "standard", "2026-11-30")).toBe(true);
    expect(isUnreleasedInFormat(card("SD01-02"), "alysion", "2026-11-24")).toBe(true);
  });

  it("keeps unannounced Alysion sets unreleased in every format", () => {
    for (const cardId of ["BD05-08", "BD06-06", "BD07-05", "SD03-05", "ED01-05"])
      for (const format of ["alysion", "standard"] as const)
        expect(isUnreleasedInFormat(card(cardId), format, "2026-12-27")).toBe(true);
  });

  it("gates the ED cards printed on paper behind the beta only in Alysion", () => {
    for (const cardId of ["ED01-01", "ED01-10"]) {
      expect(isUnreleasedInFormat(card(cardId), "alysion", "2026-12-27")).toBe(true);
      expect(isUnreleasedInFormat(card(cardId), "standard", "2026-12-27")).toBe(false);
    }
  });

  it("gates BT5 behind the beta only in Alysion", () => {
    expect(isUnreleasedInFormat(card("BT5-001"), "alysion", "2026-11-30")).toBe(true);
    expect(isUnreleasedInFormat(card("BT5-001"), "alysion:unlimited", "2026-11-30")).toBe(true);
    expect(isUnreleasedInFormat(card("BT5-001"), "standard", "2026-11-30")).toBe(false);
  });
});
