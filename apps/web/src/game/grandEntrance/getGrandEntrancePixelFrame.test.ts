import { describe, expect, it } from "vitest";
import { getGrandEntrancePixelFrame } from "@/game/grandEntrance/getGrandEntrancePixelFrame";

const at = (elapsed: number) => getGrandEntrancePixelFrame({ elapsed, build: 240, resolve: 320 });

describe("getGrandEntrancePixelFrame", () => {
  it("fills the coarsest grid block by block while the card builds", () => {
    expect(at(0)).toEqual({ columns: 5, filled: 0, scan: 0 });
    expect(at(120)).toEqual({ columns: 5, filled: 0.5, scan: 0 });
  });

  it("only ever sharpens once every block is in place", () => {
    const frames = [240, 280, 360, 440, 520, 560, 900].map(at);
    expect(frames.every((frame) => frame.filled === 1)).toBe(true);
    expect(frames.map((frame) => frame.columns)).toEqual([10, 10, 15, 15, 30, 30, 30]);
    expect(frames.at(-1)!.scan).toBe(1);
  });
});
