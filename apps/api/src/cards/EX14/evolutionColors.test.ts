import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { CardColor } from "@aegis/shared/schema/enums";
import { setupEngine, settle } from "#api/engine/testkit/harness";
import "#api/cards/index";

const { Purple, Blue, Red } = CardColor;
const bases = {
  [Purple]: ["BT10-006", "BT11-075", "BT3-083", "BT10-079", "BT3-089"],
  [Blue]: ["BT1-003", "BT1-027", "BT1-037", "BT1-038", "ST2-10"],
  [Red]: ["BT1-001", "BT1-009", "BT1-014", "BT1-020", "ST1-10"],
  [CardColor.Green]: ["BT1-007", "BT1-064", "BT1-071", "BT11-053", "BT1-080"],
  [CardColor.Yellow]: ["BT1-005", "BT1-045", "BT1-051", "BT1-057", "ST3-10"],
  [CardColor.Black]: ["BT2-005", "BT2-052", "BT2-056", "BT2-060", "BT2-064"],
};
const printed = [
  { card: "EX14-014", colors: [Blue, Purple], level: 2, cost: 1 },
  { card: "EX14-016", colors: [Blue, Purple], level: 3, cost: 3 },
  { card: "EX14-018", colors: [Blue, Purple], level: 4, cost: 4 },
  { card: "EX14-021", colors: [CardColor.Yellow, Purple], level: 2, cost: 1 },
  { card: "EX14-022", colors: [CardColor.Yellow, Purple], level: 3, cost: 3 },
  { card: "EX14-023", colors: [CardColor.Yellow, Purple], level: 4, cost: 4 },
  { card: "EX14-024", colors: [CardColor.Yellow, Purple], level: 5, cost: 4 },
  { card: "EX14-025", colors: [CardColor.Yellow, CardColor.Green, CardColor.Black], level: 6, cost: 5 },
  { card: "EX14-026", colors: [CardColor.Green], level: 2, cost: 0 },
  { card: "EX14-027", colors: [CardColor.Green, Purple], level: 2, cost: 1 },
  { card: "EX14-028", colors: [CardColor.Green], level: 3, cost: 2 },
  { card: "EX14-029", colors: [CardColor.Green, Purple], level: 3, cost: 3 },
  { card: "EX14-030", colors: [CardColor.Green, Purple], level: 4, cost: 4 },
  { card: "EX14-031", colors: [CardColor.Green, Red], level: 4, cost: 4 },
  { card: "EX14-032", colors: [CardColor.Green], level: 4, cost: 3 },
  { card: "EX14-033", colors: [CardColor.Green], level: 5, cost: 4 },
  { card: "EX14-034", colors: [CardColor.Green, Red], level: 5, cost: 4 },
  { card: "EX14-037", colors: [Purple], level: 2, cost: 0 },
  { card: "EX14-038", colors: [Purple], level: 2, cost: 0 },
  { card: "EX14-039", colors: [Purple], level: 2, cost: 0 },
  { card: "EX14-040", colors: [Purple], level: 2, cost: 0 },
  { card: "EX14-042", colors: [Purple], level: 3, cost: 2 },
  { card: "EX14-043", colors: [Purple], level: 3, cost: 2 },
  { card: "EX14-044", colors: [Purple, CardColor.Green], level: 3, cost: 3 },
  { card: "EX14-045", colors: [Purple], level: 3, cost: 2 },
  { card: "EX14-047", colors: [Purple], level: 4, cost: 3 },
  { card: "EX14-048", colors: [Purple], level: 4, cost: 3 },
  { card: "EX14-049", colors: [Purple], level: 4, cost: 3 },
  { card: "EX14-052", colors: [Purple], level: 4, cost: 3 },
  { card: "EX14-053", colors: [Purple, Red], level: 5, cost: 4 },
  { card: "EX14-056", colors: [Purple, CardColor.Green], level: 5, cost: 3 },
  { card: "EX14-057", colors: [Purple, CardColor.Green], level: 5, cost: 5 },
  { card: "EX14-058", colors: [Purple, Blue], level: 5, cost: 5 },
  { card: "EX14-059", colors: [Purple, CardColor.Green], level: 5, cost: 4 },
  { card: "EX14-061", colors: [Purple, Red, Blue], level: 6, cost: 5 },
] as const;

it("EX14-002 is green with no evolution circle", () => {
  expect(getCardDefinition("EX14-002")).toMatchObject({ colors: [CardColor.Green], evoCosts: [] });
});
it.each(["EX14-003", "EX14-004", "EX14-005", "EX14-006", "EX14-007", "EX14-008", "EX14-070"])(
  "%s is purple with no evolution circle",
  (card) => {
    expect(getCardDefinition(card)).toMatchObject({ colors: [Purple], evoCosts: [] });
  },
);
it.each(printed)("$card matches the printed color order and evolution circle", ({ card, colors, level, cost }) => {
  expect(getCardDefinition(card)).toMatchObject({
    colors,
    evoCosts: colors.map((color) => ({ color, level, memoryCost: cost })),
  });
});

const ordinary = printed.flatMap(({ card, colors, level, cost }) => {
  const offColor = ([CardColor.Green, Red, Blue] as const).find((candidate) =>
    colors.every((color) => color !== candidate),
  )!;
  return [...colors, offColor].map((color) => ({
    card,
    base: bases[color][level - 2]!,
    cost: color === offColor ? undefined : cost,
    alternate: false,
  }));
});
const alternateRoutes = [
  ["EX14-014", "EX14-007", 0],
  ["EX14-016", "EX14-014", 2],
  ["EX14-016", "BT14-021", 2],
  ["EX14-018", "EX14-016", 3],
  ["EX14-018", "BT11-063", 3],
  ["EX14-021", "EX2-003", 0],
  ["EX14-021", "ST26-01", 0],
  ["EX14-021", "EX14-004", 0],
  ["EX14-022", "EX14-021", 2],
  ["EX14-022", "EX8-031", 2],
  ["EX14-022", "P-252", 2],
  ["EX14-022", "BT1-027", undefined],
  ["EX14-023", "EX14-022", 3],
  ["EX14-023", "BT10-036", 3],
  ["EX14-023", "BT27-027", 3],
  ["EX14-023", "BT1-036", undefined],
  ["EX14-024", "P-223", 1],
  ["EX14-024", "EX4-030", 1],
  ["EX14-024", "BT5-044", 1],
  ["EX14-024", "BT10-041", undefined],
  ["EX14-024", "EX8-037", undefined],
  ["EX4-028", "EX14-022", 3],
  ["ST22-05", "EX14-024", 1],
  ["EX14-025", "EX12-034", 4],
  ["EX14-025", "EX12-065", 4],
  ["EX14-025", "EX12-056", undefined],
  ["EX14-025", "ST1-10", undefined],
  ["EX14-026", "EX14-002", 0],
  ["EX14-027", "EX14-003", 0],
  ["EX14-028", "EX14-026", 2],
  ["EX14-028", "BT1-029", 2],
  ["EX14-029", "EX14-027", 2],
  ["EX14-030", "EX14-029", 3],
  ["EX14-032", "EX14-028", 3],
  ["EX14-032", "BT1-036", 3],
  ["EX14-033", "BT13-056", 2],
  ["EX14-033", "EX5-043", 2],
  ["EX14-044", "EX14-039", 2],
  ["EX14-044", "BT1-027", 2],
  ["EX14-053", "EX14-047", 3],
  ["EX14-053", "BT11-083", 3],
  ["EX14-056", "EX14-057", 1],
  ["EX14-056", "BT13-091", 1],
  ["EX14-057", "EX14-056", 2],
  ["EX14-057", "EX10-021", 2],
  ["EX14-058", "EX14-018", 4],
  ["EX14-058", "BT10-023", 4],
  ["EX14-058", "BT15-029", 4],
  ["EX14-059", "EX14-052", 3],
  ["EX14-059", "BT1-040", 3],
  ["EX14-061", "EX12-065", 4],
  ["EX14-061", "EX12-047", 4],
  ["EX14-061", "EX12-063", undefined],
  ["EX14-061", "ST3-10", undefined],
] as const;
it.each([...ordinary, ...alternateRoutes.map(([card, base, cost]) => ({ card, base, cost, alternate: true }))])(
  "$card checks $base and charges $cost memory (alternate=$alternate)",
  async ({ card, base, cost, alternate }) => {
    const s = setupEngine({
      0: { breeding: { card: base, as: "base" }, hand: [{ card, as: "evolution" }], deck: ["BT1-009"] },
    });
    s.state.memory = 6;
    await s.ready();
    const host = s.perm("base");
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: host.permanentId,
        instanceId: s.inst("evolution").instanceId,
        useAlternateCost: alternate,
      }).ok,
    ).toBe(cost !== undefined);
    await settle();
    expect(host.topCard.cardId).toBe(cost === undefined ? base : card);
    expect(host.stack.map((c) => c.cardId)).toEqual(cost === undefined ? [] : [base]);
    expect(s.state.memory).toBe(6 - (cost ?? 0));
  },
);
