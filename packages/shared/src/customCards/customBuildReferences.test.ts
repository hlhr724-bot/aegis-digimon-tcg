import { describe, expect, it } from "vitest";
import { formatCustomBuildReferences } from "#shared/customCards/formatCustomBuildReferences";
import { parseCustomBuildReferences } from "#shared/customCards/parseCustomBuildReferences";

describe("custom build references of a room", () => {
  it("lists each build of a room once, in seat order", () => {
    const first = { setId: "K7M4Q2XP", build: 17 };
    const second = { setId: "B3N8T5WR", build: 2 };

    expect(formatCustomBuildReferences([first, second])).toBe("K7M4Q2XP:17,B3N8T5WR:2");
    expect(formatCustomBuildReferences([first, first])).toBe("K7M4Q2XP:17");
    expect(parseCustomBuildReferences("K7M4Q2XP:17,B3N8T5WR:2")).toEqual([first, second]);
  });

  it("reads no build from an official room and skips a malformed entry", () => {
    expect(parseCustomBuildReferences("")).toEqual([]);
    expect(parseCustomBuildReferences(undefined)).toEqual([]);
    expect(parseCustomBuildReferences("K7M4Q2XP:17,nonsense")).toEqual([{ setId: "K7M4Q2XP", build: 17 }]);
  });
});
