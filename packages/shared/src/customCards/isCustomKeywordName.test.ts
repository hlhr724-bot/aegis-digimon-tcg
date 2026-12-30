import { describe, expect, it } from "vitest";
import { isCustomKeywordName } from "#shared/customCards/isCustomKeywordName";

describe("custom keyword names", () => {
  it.each(["Berserk", "Last Stand", "Dragon's Wrath", "Fúria", "狂戦士", "Night-Hunt 2"])("allows %s", (name) => {
    expect(isCustomKeywordName(name)).toBe(true);
  });

  it.each([
    ["an official keyword", "Blocker"],
    ["an official keyword in another spelling", "de-digivolve"],
    ["a name the engine would read as an official keyword", "Rush Down"],
    ["a name with a numeric start", "2 Fast"],
    ["a name with brackets", "Berserk＞"],
    ["a name with outer spaces", " Berserk"],
    ["an empty name", ""],
    ["a name that is too long", "B".repeat(25)],
  ])("refuses %s", (_description, name) => {
    expect(isCustomKeywordName(name)).toBe(false);
  });
});
