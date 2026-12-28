import { describe, expect, it } from "vitest";
import { getGrandEntrancePixelFrame } from "@/game/grandEntrance/getGrandEntrancePixelFrame";

const at = (elapsed: number) => getGrandEntrancePixelFrame({ elapsed, build: 240, resolve: 320 });

describe("getGrandEntrancePixelFrame", () => {
  it("draws the outline from the bottom up before any of the picture shows", () => {
    expect(at(0)).toEqual({ line: 1, rendered: 0 });
    expect(at(120)).toEqual({ line: 0.5, rendered: 0 });
  });

  it("renders the picture from the top down once the outline is whole", () => {
    expect(at(240)).toEqual({ line: 0, rendered: 0 });
    expect(at(400)).toEqual({ line: 0.5, rendered: 0.5 });
    expect(at(900)).toEqual({ line: 1, rendered: 1 });
  });
});
