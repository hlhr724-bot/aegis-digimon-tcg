import { expect, it } from "vitest";
import { requireCardDefinition } from "#shared/cards/registry";
import { readCustomZoneExpander } from "#shared/customCards/readCustomZoneExpander";
import type { CardEffect } from "#shared/effects/ir/card";
import type { Filter } from "#shared/effects/ir/filters/filter";

const createEffect = ({ zones, sourceFilter }: { zones: string[]; sourceFilter: Filter }) =>
  ({
    trigger: "YourTurn",
    actions: [
      {
        kind: "Replacement",
        event: "wouldBePlayed",
        sourceFilter,
        actions: [{ kind: "DigiXrosMaterialZoneExpansion", zones, duration: "forTheTurn" }],
      },
    ],
  }) as unknown as CardEffect;

it("opens the space under Tamers without a limit, for one played card at a time", () => {
  const expander = readCustomZoneExpander([
    createEffect({ zones: ["underTamers"], sourceFilter: { count: 1, hasDigiXrosRequirements: true } }),
  ]);
  expect(expander).toMatchObject({ underTamerMax: 100, trashMax: 0, requiresSinglePlay: true, yourTurnOnly: true });
  expect(expander?.appliesTo(requireCardDefinition("BT10-008"))).toBe(true);
});

it("allows one card from each place when the trash is open too", () => {
  const effect = createEffect({ zones: ["underTamers", "trash"], sourceFilter: {} });
  expect(readCustomZoneExpander([effect])).toMatchObject({ underTamerMax: 1, trashMax: 1, requiresSinglePlay: false });
});

it("helps only the cards that its filter names", () => {
  const { nameEn, types = [] } = requireCardDefinition("BT10-008");
  const appliesTo = (sourceFilter: Filter) =>
    readCustomZoneExpander([createEffect({ zones: ["underTamers"], sourceFilter })])?.appliesTo(
      requireCardDefinition("BT10-008"),
    );
  expect(appliesTo({ nameOrTrait: [{ tokens: [nameEn], match: "nameExact" }] })).toBe(true);
  expect(appliesTo({ nameOrTrait: [{ tokens: [types[0] ?? ""], match: "trait" }] })).toBe(true);
  expect(appliesTo({ nameOrTrait: [{ tokens: ["Tidefolk"], match: "trait" }] })).toBe(false);
  expect(appliesTo({ levels: [3] })).toBe(false);
});

it("finds nothing in effects without a zone", () => {
  expect(readCustomZoneExpander([{ trigger: "OnPlay", actions: [] }])).toBeUndefined();
});
