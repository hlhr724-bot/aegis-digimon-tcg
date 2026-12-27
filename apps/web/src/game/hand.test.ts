import { describe, expect, it } from "vitest";
import { handOverlap } from "./piece";

const CARD_WIDTH = 132;
const MIN_OVERLAP = 34;
/** What the fan actually occupies, tilted end cards included. */
const fannedWidth = (cards: number, overlap: number, cardWidth = CARD_WIDTH) =>
  cardWidth * cards - overlap * (cards - 1) + 40;

describe("hand fan overlap", () => {
  it("keeps the printed spacing while the hand fits", () => {
    expect(handOverlap(5, 900)).toBe(MIN_OVERLAP);
    expect(handOverlap(1, 300)).toBe(MIN_OVERLAP);
  });

  it("uses the edges for flat cards that need no room to tilt", () => {
    const overlap = handOverlap(5, 366, 95, 43, -6, 8);
    expect(95 * 5 - overlap * 4).toBeLessThanOrEqual(358);
    expect((95 - overlap) / 95).toBeGreaterThan(0.65);
  });

  it("tightens the fan until it fits the dock", () => {
    for (const [cards, width] of [
      [7, 600],
      [10, 700],
      [12, 520],
    ] as const) {
      const overlap = handOverlap(cards, width);
      expect(overlap).toBeGreaterThan(MIN_OVERLAP);
      expect(fannedWidth(cards, overlap)).toBeLessThanOrEqual(width);
    }
  });

  it("never hides a card past its cost and level corner", () => {
    expect(handOverlap(20, 200)).toBeLessThanOrEqual(CARD_WIDTH - 22);
  });

  it("Discord 1557141287948521624: fits a 20-card hand in the 576px desktop dock without scrolling", () => {
    const overlap = handOverlap(20, 576, 112);
    expect(fannedWidth(20, overlap, 112)).toBeLessThanOrEqual(576);
  });

  it("scales the spacing with the compact card the tablet dock uses", () => {
    const overlap = handOverlap(8, 520, 104);
    expect(overlap).toBeGreaterThan(0);
    expect(fannedWidth(8, overlap, 104)).toBeLessThanOrEqual(520);
  });

  it("keeps a whole touch target visible when the pointer is a finger", () => {
    const TOUCH_EXPOSURE = 44;
    const overlap = handOverlap(20, 200, 104, TOUCH_EXPOSURE);
    expect(overlap).toBeLessThanOrEqual(104 - TOUCH_EXPOSURE);
  });

  it("spreads the cards apart until a full row has to overlap", () => {
    expect(handOverlap(3, 374, 56, 26, -6)).toBe(-6);
    const overlap = handOverlap(10, 374, 56, 26, -6);
    expect(overlap).toBeGreaterThan(0);
    expect(fannedWidth(10, overlap, 56)).toBeLessThanOrEqual(374);
  });

  it("falls back to the printed spacing before the dock is measured", () => {
    expect(handOverlap(8, 0)).toBe(MIN_OVERLAP);
  });
});
