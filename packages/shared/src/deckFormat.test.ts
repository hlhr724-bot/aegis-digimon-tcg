import { describe, expect, it } from "vitest";
import {
  deckFormat,
  createDeckFormat,
  deckFormatSettings,
  formatCardViolation,
  formatCopyLimit,
  formatPairViolations,
  historicalDeckFormats,
  isDeckFormat,
} from "./deckFormat.js";
import { deckLegality } from "./decks/legality.js";

describe("deck formats", () => {
  it("offers a product from its online date before its store date", () => {
    expect(historicalDeckFormats("2026-12-03")).not.toContain("BT27");
    expect(historicalDeckFormats("2026-12-04")).toContain("BT27");
  });

  it("offers released products including BT13, excluding unknown and unverified products", () => {
    expect(historicalDeckFormats("2023-07-21")).toContain("BT13");
    expect(historicalDeckFormats("2023-07-21")).not.toContain("BT14");
    expect(isDeckFormat("BT999")).toBe(false);
    expect(isDeckFormat("LM")).toBe(false);
    expect(deckFormat(undefined)).toBe("standard");
    expect(deckFormat(undefined, true)).toBe("unlimited");
  });
  it("includes earlier boosters, starters and dated promos, and excludes later or undated cards", () => {
    for (const id of ["BT1-010", "BT13-012", "EX4-019", "ST14-02", "P-079"])
      expect(formatCardViolation(id, "BT13")).toBeUndefined();
    for (const id of ["BT14-033", "ST15-01", "P-123", "LM-051"]) expect(formatCardViolation(id, "BT13")).toBeDefined();
  });
  it.each([
    ["LM-001", "EX5", "BT15"],
    ["LM-020", "EX5", "BT15"],
    ["LM-021", "BT18", "EX8"],
    ["LM-038", "BT18", "EX8"],
    ["LM-039", "BT20", "BT21"],
    ["LM-044", "BT20", "BT21"],
    ["LM-045", "EX10", "BT23"],
    ["LM-050", "EX10", "BT23"],
    ["LM-051", "EX11", "AD1"],
    ["LM-056", "EX11", "AD1"],
    ["LM-057", "EX12", "BT26"],
    ["LM-062", "EX12", "BT26"],
  ] as const)("includes %s only after its own English product becomes available", (cardId, before, after) => {
    expect(formatCardViolation(cardId, before)).toContain("card pool");
    expect(formatCardViolation(cardId, after)).toBeUndefined();
    expect(formatCardViolation(cardId, `${after}:unlimited`)).toBeUndefined();
    expect(formatCardViolation(cardId, "EX13")).toBeUndefined();
  });
  it("keeps later LM products outside the EX13 pool", () => {
    for (const cardId of ["LM-063", "LM-068"]) {
      expect(formatCardViolation(cardId, "EX13")).toContain("EX13 card pool");
      expect(formatCardViolation(cardId, "EX13:unlimited")).toContain("EX13 card pool");
    }
    expect(formatCardViolation("LM-051", "EX13:pauper")).toContain("C/U");
  });
  it("uses the historical restrictions, including restrictions later lifted", () => {
    expect(formatCopyLimit("BT13-012", "BT13")).toBe(4);
    expect(formatCopyLimit("BT13-012", "standard")).toBe(1);
    expect(formatCopyLimit("BT6-015", "BT13")).toBe(1);
    expect(formatCopyLimit("BT6-015", "BT6")).toBe(4);
    expect(formatCopyLimit("BT7-072", "BT7")).toBe(4);
    expect(formatCopyLimit("BT7-072", "BT8")).toBe(1);
    expect(formatCopyLimit("BT6-015", "BT14")).toBe(4);
    expect(formatCopyLimit("BT5-109", "BT13")).toBe(0);
    expect(formatCopyLimit("BT5-109", "unlimited")).toBe(4);
    expect(formatPairViolations(["EX2-007", "EX7-064"], "BT13")).toEqual([]);
    expect(formatPairViolations(["EX2-007", "EX7-064"], "standard")).toHaveLength(1);
    expect(formatPairViolations(["EX5-065", "BT13-102"], "EX5")).toHaveLength(1);
    expect(formatPairViolations(["EX5-065", "BT13-102"], "BT13")).toHaveLength(0);
    expect(formatPairViolations(["EX5-065", "BT13-102"], "standard")).toHaveLength(0);
  });
  it("Pauper uses base C/U rarity for main cards and eggs and retains printed limits", () => {
    expect(formatCardViolation("BT1-009", "pauper")).toBeUndefined();
    expect(formatCardViolation("BT1-002", "pauper")).toBeUndefined();
    expect(formatCardViolation("BT1-025", "pauper")).toContain("C/U");
    expect(formatCopyLimit("BT6-085", "pauper")).toBe(50);
    expect(formatCopyLimit("BT1-010", "unlimited")).toBe(4);
    const deck = { mainDeck: Array<string>(50).fill("BT6-085"), eggDeck: ["BT1-002"] };
    expect(deckLegality(deck, { format: "pauper" }).legal).toBe(true);
    expect(deckLegality({ ...deck, eggDeck: ["BT1-025"] }, { format: "pauper" }).legal).toBe(false);
  });
  it("combines every dated set with independent rules and rejects malformed combinations", () => {
    for (const set of historicalDeckFormats()) {
      for (const rules of ["standard", "pauper", "unlimited"] as const) {
        const format = createDeckFormat(set, rules);
        expect(isDeckFormat(format)).toBe(true);
        expect(deckFormatSettings(format)).toEqual({ set, rules });
      }
    }
    expect(createDeckFormat("all", "pauper")).toBe("pauper");
    for (const format of ["BT13:standard", "BT13:invalid", "BT13:pauper:unlimited", "BT999:unlimited", "LM:pauper"])
      expect(isDeckFormat(format)).toBe(false);
  });
  it("BT13 Pauper combines historical restrictions, rarity and card-pool limits", () => {
    expect(formatCardViolation("BT13-012", "BT13:pauper")).toBeUndefined();
    expect(formatCopyLimit("BT13-012", "BT13:pauper")).toBe(4);
    expect(formatCardViolation("BT1-025", "BT13:pauper")).toContain("C/U");
    expect(formatCardViolation("BT14-033", "BT13:pauper")).toBeDefined();
    expect(formatPairViolations(["EX5-065", "BT13-102"], "EX5:pauper")).toHaveLength(1);
  });
  it("Alysion limits the pool to the app's products and applies only the Alysion banlist", () => {
    expect(isDeckFormat("alysion")).toBe(true);
    expect(isDeckFormat("alysion:pauper")).toBe(true);
    expect(deckFormatSettings("alysion:unlimited")).toEqual({ set: "alysion", rules: "unlimited" });
    for (const id of [
      "BT1-084",
      "BT2-112",
      "BT3-112",
      "BT4-115",
      "ST1-01",
      "ST6-16",
      "BD01-02",
      "BD04-10",
      "P-001",
      "P-015",
      "P-022",
      "P-027",
      "SD01-02",
      "SD02-04",
      "BD06-06",
      "BD07-05",
    ])
      expect(formatCardViolation(id, "alysion")).toBeUndefined();
    for (const id of ["BT6-001", "ST7-01", "P-028", "P-029", "EX1-001", "BT27-006"])
      expect(formatCardViolation(id, "alysion")).toContain("Alysion card pool");
    expect(formatCopyLimit("BT2-047", "alysion")).toBe(1);
    expect(formatCopyLimit("BT3-103", "alysion")).toBe(1);
    expect(formatCopyLimit("BT2-090", "standard")).toBe(0);
    expect(formatCopyLimit("BT2-090", "alysion")).toBe(4);
    expect(formatCopyLimit("BT1-090", "alysion")).toBe(4);
    expect(formatCopyLimit("BT2-047", "alysion:unlimited")).toBe(4);
  });
  it("keeps app-only Alysion cards out of every tabletop format", () => {
    for (const format of ["standard", "unlimited", "pauper", "BT13", "AD1:unlimited"] as const)
      expect(formatCardViolation("BD04-10", format)).toContain("Alysion format only");
  });
  it("allows the BD, SD and ED cards that ST25, ST26 and Welcome Tamers Pack Vol. 3 print on paper", () => {
    for (const id of ["BD01-03", "BD02-02", "BD02-08", "SD01-02", "SD02-04", "ED01-01", "ED01-09"])
      expect(formatCardViolation(id, "standard")).toBeUndefined();
  });
  it("keeps BD, SD and ED cards without a paper print out of every tabletop format", () => {
    for (const format of ["standard", "unlimited", "BT13"] as const)
      for (const id of ["BD02-01", "BD01-06", "SD01-01", "SD02-07", "ED01-03", "ED01-08"])
        expect(formatCardViolation(id, format)).toContain("Alysion format only");
    for (const id of ["BD02-01", "SD02-07", "ED01-05"]) expect(formatCardViolation(id, "alysion")).toBeUndefined();
  });
  it("keeps the ED cards printed on paper inside the Alysion pool", () => {
    for (const id of ["ED01-01", "ED01-02", "ED01-09", "ED01-10"])
      expect(formatCardViolation(id, "alysion")).toBeUndefined();
  });
  it("set Unlimited lifts bans while retaining the historical pool and printed limits", () => {
    expect(formatCopyLimit("BT5-109", "BT13:unlimited")).toBe(4);
    expect(formatCardViolation("BT5-109", "BT13:unlimited")).toBeUndefined();
    expect(formatCardViolation("BT14-033", "BT13:unlimited")).toContain("BT13 card pool");
    expect(formatCopyLimit("BT6-085", "BT13:unlimited")).toBe(50);
    expect(formatPairViolations(["EX5-065", "BT13-102"], "EX5:unlimited")).toEqual([]);
  });
});
