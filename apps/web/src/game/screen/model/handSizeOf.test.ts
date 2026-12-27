import { describe, expect, it } from "vitest";
import { handSizeOf } from "./handSizeOf";

const layout = { portraitArena: true, handCardWidth: 88, handMinExposure: 44 };
const sizeOf = (overrides: Partial<Parameters<typeof handSizeOf>[0]> = {}) =>
  handSizeOf({ layout, picking: false, available: true, enlarged: false, ...overrides });

describe("hand size", () => {
  it("starts compact on the portrait board", () => {
    expect(sizeOf()).toMatchObject({ dockCardWidth: 44, cardWidth: 44, minExposure: 26, compact: true });
  });

  it.each([
    { enlarged: true, cardWidth: 94 },
    { picking: true, cardWidth: 106 },
  ])("grows the cards but not the dock: %o", ({ cardWidth, ...overrides }) => {
    expect(sizeOf(overrides)).toMatchObject({ dockCardWidth: 44, cardWidth, compact: false, enlarged: true });
  });

  it("never buries the centre of a card an effect asks for", () => {
    const { cardWidth, minExposure } = sizeOf({ picking: true });
    expect(minExposure).toBeGreaterThan(cardWidth / 2);
  });

  it("fits seven open cards across a phone before the row scrolls", () => {
    const { cardWidth, minExposure } = sizeOf({ enlarged: true });
    expect(cardWidth + 6 * minExposure!).toBeLessThanOrEqual(366 - 8);
  });

  it("keeps a short phone's cards readable at both sizes", () => {
    const short = { layout: { ...layout, handCardWidth: 52 } };
    expect(sizeOf(short).cardWidth).toBe(40);
    expect(sizeOf({ ...short, enlarged: true }).cardWidth).toBe(84);
  });

  it.each([{ available: false }, { layout: { ...layout, portraitArena: false } }])(
    "leaves other hands at their size: %o",
    (overrides) => {
      expect(sizeOf({ ...overrides, enlarged: true })).toMatchObject({
        dockCardWidth: 88,
        cardWidth: 88,
        compact: false,
        enlarged: false,
      });
    },
  );
});
