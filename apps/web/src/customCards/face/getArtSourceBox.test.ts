import { describe, expect, it } from "vitest";
import { getArtSourceBox } from "@/customCards/face/getArtSourceBox";

const slot = { width: 200, height: 100 };

describe("art position", () => {
  it("covers the slot from the center", () => {
    const box = getArtSourceBox({
      image: { width: 400, height: 400 },
      slot,
      crop: { zoom: 1, offsetX: 0, offsetY: 0 },
    });
    expect(box).toEqual({ x: 0, y: 100, width: 400, height: 200 });
  });

  it("reaches the image edges and never leaves the image", () => {
    const image = { width: 400, height: 400 };
    expect(getArtSourceBox({ image, slot, crop: { zoom: 2, offsetX: 1, offsetY: -1 } })).toEqual({
      x: 200,
      y: 0,
      width: 200,
      height: 100,
    });
    expect(getArtSourceBox({ image, slot, crop: { zoom: 0, offsetX: 9, offsetY: 9 } })).toEqual({
      x: 0,
      y: 200,
      width: 400,
      height: 200,
    });
  });
});
