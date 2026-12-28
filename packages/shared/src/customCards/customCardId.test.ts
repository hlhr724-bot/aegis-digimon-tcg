import { describe, expect, it } from "vitest";
import { allCardIds, requireCardDefinition } from "#shared/cards/registry";
import { formatCustomBuildReference } from "#shared/customCards/formatCustomBuildReference";
import { formatCustomCardDisplayId } from "#shared/customCards/formatCustomCardDisplayId";
import { formatCustomCardId } from "#shared/customCards/formatCustomCardId";
import { isCustomCardId } from "#shared/customCards/isCustomCardId";
import { isCustomSetCode } from "#shared/customCards/isCustomSetCode";
import { parseCustomBuildReference } from "#shared/customCards/parseCustomBuildReference";
import { parseCustomCardId } from "#shared/customCards/parseCustomCardId";

const reference = { setId: "K7M4Q2XP", build: 17, cardNumber: 6 };

describe("custom card ids", () => {
  it("round trips a set, build and card number", () => {
    expect(formatCustomCardId(reference)).toBe("CCK7M4Q2XPB17-006");
    expect(parseCustomCardId("CCK7M4Q2XPB17-006")).toEqual(reference);
    expect(parseCustomCardId(formatCustomCardId({ setId: "BBBBBBBB", build: 1, cardNumber: 999 }))).toEqual({
      setId: "BBBBBBBB",
      build: 1,
      cardNumber: 999,
    });
  });

  it.each([
    "CCK7M4Q2XPB17-000",
    "CCK7M4Q2XPB0-001",
    "CCK7M4Q2XPB017-001",
    "CCK7M4Q2X0B17-006",
    "CCK7M4Q2XPB17-06",
    "CCK7M4Q2XPB17-006\n",
    "TBR-006",
    "constructor",
    undefined,
    7,
  ])("refuses %j", (value) => {
    expect(isCustomCardId(value)).toBe(false);
  });

  it("refuses to format an invalid reference", () => {
    expect(() => formatCustomCardId({ ...reference, setId: "lowercas" })).toThrow("Invalid custom build");
    expect(() => formatCustomCardId({ ...reference, cardNumber: 1000 })).toThrow("Invalid custom card number");
  });

  it("never matches an official card id or token", () => {
    expect(allCardIds().filter(isCustomCardId)).toEqual([]);
    expect(allCardIds().filter((cardId) => requireCardDefinition(cardId).set.startsWith("C"))).toEqual([]);
  });

  it("shows the author's set code and number", () => {
    expect(formatCustomCardDisplayId({ setCode: "TBR", cardNumber: 6 })).toBe("TBR-006");
  });
});

it("round trips a custom build reference and refuses malformed ones", () => {
  expect(formatCustomBuildReference(reference)).toBe("K7M4Q2XP:17");
  expect(parseCustomBuildReference("K7M4Q2XP:17")).toEqual({ setId: "K7M4Q2XP", build: 17 });
  for (const value of ["", "K7M4Q2XP", "K7M4Q2XP:0", "K7M4Q2XP:1:2", "k7m4q2xp:1", null]) {
    expect(parseCustomBuildReference(value)).toBeUndefined();
  }
});

it("reserves official set prefixes so a display id cannot look like an official card", () => {
  expect(["TB", "TBR", "TIDE"].every(isCustomSetCode)).toBe(true);
  expect(["BT", "LM", "EX", "T", "TIDES", "tbr", "TB1", 12].some(isCustomSetCode)).toBe(false);
});
