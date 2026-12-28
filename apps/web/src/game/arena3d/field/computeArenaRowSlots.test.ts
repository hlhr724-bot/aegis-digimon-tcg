import type { Permanent } from "@aegis/shared";
import { describe, expect, it } from "vitest";
import type { FieldCardAlignment } from "@/design/arenaAppearance/FieldCardAlignment";
import { BattleLanes } from "@/design/battleLanes";
import { CARD_DIMENSIONS } from "@/design/webglCard/cardDimensions";
import { ARENA_PILE_CARD_WIDTH, ARENA_ROW_LAYOUT } from "@/game/arena3d/field/arenaWorldLayout";
import type { ArenaRowSlot } from "@/game/arena3d/field/ArenaRowSlot";
import { ArenaLayoutVariant } from "@/game/arena3d/field/ArenaLayoutVariant";
import { computeArenaRowSlots } from "@/game/arena3d/field/computeArenaRowSlots";
import { getArenaColumnX } from "@/game/arena3d/field/getArenaColumnX";
import { resolveArenaLanes } from "@/game/arena3d/field/resolveArenaLanes";
import { Side } from "@/game/side";

function buildPermanent(permanentId: string, stackSize = 0): Permanent {
  return {
    permanentId,
    topCard: { instanceId: `${permanentId}-top`, cardId: "BT1-010", faceUp: true },
    stack: Array.from({ length: stackSize }, (_, index) => ({
      instanceId: `${permanentId}-${index}`,
      cardId: "BT1-001",
      faceUp: true,
    })),
    linked: [],
    isSuspended: false,
  } as unknown as Permanent;
}

function buildPermanents(prefix: string, count: number): Permanent[] {
  return Array.from({ length: count }, (_, index) => buildPermanent(`${prefix}${index}`));
}

const NEVER_SUSPENDED = () => false;
const LAYOUTS = Object.values(ArenaLayoutVariant);

function buildCrowdedArrangement({ digimonCount, supportCount }: { digimonCount: number; supportCount: number }) {
  return {
    digimon: buildPermanents("d", digimonCount),
    support: buildPermanents("s", supportCount).map((permanent) => ({
      key: permanent.permanentId,
      members: [permanent],
    })),
  };
}

function measureHalfWidth(slot: ArenaRowSlot): number {
  return (slot.suspended ? slot.width * CARD_DIMENSIONS.height : slot.width) / 2;
}

function measureHalfDepth(slot: ArenaRowSlot): number {
  return (slot.suspended ? slot.width : slot.width * CARD_DIMENSIONS.height) / 2;
}

function expectCardsApart(slots: readonly ArenaRowSlot[]) {
  for (const [index, slot] of slots.entries()) {
    for (const other of slots.slice(index + 1)) {
      const isApart =
        Math.abs(slot.x - other.x) > measureHalfWidth(slot) + measureHalfWidth(other) ||
        Math.abs(slot.z - other.z) > measureHalfDepth(slot) + measureHalfDepth(other);
      expect(isApart).toBe(true);
    }
  }
}

describe.each(LAYOUTS)("computeArenaRowSlots on the $name layout", ({ lanes, bounds, zones }) => {
  it.each([
    ["left", [0, 1, 0]],
    ["right", [3, 4, 4]],
  ] as const)("aligns both players' Digimon and support to the screen %s", (alignment, columns) => {
    for (const side of [Side.Viewer, Side.Opponent]) {
      const slots = computeArenaRowSlots({
        side,
        lanes,
        alignment,
        arrangement: {
          digimon: buildPermanents("d", 2),
          support: [{ key: "t", members: [buildPermanent("t")] }],
        },
        isSuspended: NEVER_SUSPENDED,
      });
      expect(slots.map((slot) => slot.column)).toEqual(columns);
      expect(slots.map((slot) => slot.fieldKey)).toEqual(["d0", "d1", "t"]);
    }
  });

  it("aligns a packed row without reversing suspended cards or moving their sources out of bounds", () => {
    const digimon = [buildPermanent("a", 3), buildPermanent("b", 3)];
    const positions = (alignment: FieldCardAlignment) =>
      computeArenaRowSlots({
        side: Side.Viewer,
        lanes,
        alignment,
        arrangement: { digimon, support: [] },
        isSuspended: () => true,
      });
    const left = positions("left");
    const right = positions("right");
    const center = positions("center");
    expect(left.map((slot) => slot.column)).toEqual([undefined, undefined]);
    expect(left[0]!.x).toBeLessThan(center[0]!.x);
    expect(right[0]!.x).toBeGreaterThan(center[0]!.x);
    expect(right[0]!.x).toBeLessThan(right[1]!.x);
    expect(left[0]!.x).toBeGreaterThan(-lanes.halfWidth);
    expect(right[1]!.x).toBeLessThan(lanes.halfWidth);
  });

  it("places both players' cards on mirrored columns", () => {
    const viewer = computeArenaRowSlots({
      side: Side.Viewer,
      lanes,
      arrangement: { digimon: buildPermanents("a", 2), support: [] },
      isSuspended: NEVER_SUSPENDED,
    });
    const opponent = computeArenaRowSlots({
      side: Side.Opponent,
      lanes,
      arrangement: { digimon: buildPermanents("b", 2), support: [] },
      isSuspended: NEVER_SUSPENDED,
    });
    expect(viewer.map((slot) => slot.z)).toEqual([lanes.digimonDepth, lanes.digimonDepth]);
    expect(viewer.map((slot) => slot.column)).toEqual([1, 2]);
    expect(opponent.map((slot) => slot.column)).toEqual([2, 3]);
    expect(opponent.map((slot) => 0 - slot.x + 0).sort()).toEqual(viewer.map((slot) => slot.x).sort());
    expect(opponent[0]!.z).toBe(-lanes.digimonDepth);
  });

  it("gives digimon and support cards the same size and columns", () => {
    const slots = computeArenaRowSlots({
      side: Side.Viewer,
      lanes,
      arrangement: {
        digimon: buildPermanents("d", 5),
        support: buildPermanents("s", 5).map((permanent) => ({ key: permanent.permanentId, members: [permanent] })),
      },
      isSuspended: NEVER_SUSPENDED,
    });
    const digimon = slots.filter((slot) => slot.z === lanes.digimonDepth);
    const support = slots.filter((slot) => slot.z === lanes.supportDepth);
    expect(new Set(slots.map((slot) => slot.width))).toEqual(new Set([ARENA_ROW_LAYOUT.cardWidth]));
    expect(support.map((slot) => slot.x)).toEqual(digimon.map((slot) => slot.x));
    expect(digimon.map((slot) => slot.x)).toEqual([0, 1, 2, 3, 4].map((column) => getArenaColumnX(column, lanes)));
  });

  it("keeps group keys and members for grouped support cards", () => {
    const tamer = buildPermanent("t1");
    const copy = buildPermanent("t2");
    const [slot] = computeArenaRowSlots({
      side: Side.Viewer,
      lanes,
      arrangement: { digimon: [], support: [{ key: "t1", members: [tamer, copy] }] },
      isSuspended: NEVER_SUSPENDED,
    });
    expect(slot!.fieldKey).toBe("t1");
    expect(slot!.members.map((member) => member.permanentId)).toEqual(["t1", "t2"]);
    expect(slot!.z).toBe(lanes.supportDepth);
  });

  it.each([
    { digimonCount: 8, supportCount: 0 },
    { digimonCount: 8, supportCount: 3 },
    { digimonCount: 12, supportCount: 2 },
    { digimonCount: 3, supportCount: 10 },
  ])(
    "keeps $digimonCount Digimon and $supportCount support cards readable and apart",
    ({ digimonCount, supportCount }) => {
      for (const isSuspended of [NEVER_SUSPENDED, () => true]) {
        const slots = computeArenaRowSlots({
          side: Side.Viewer,
          lanes,
          arrangement: buildCrowdedArrangement({ digimonCount, supportCount }),
          isSuspended,
        });
        expect(slots).toHaveLength(digimonCount + supportCount);
        expect(Math.min(...slots.map((slot) => slot.width))).toBeGreaterThanOrEqual(0.68);
        expectCardsApart(slots);
        for (const slot of slots) {
          expect(Math.abs(slot.x) + measureHalfWidth(slot)).toBeLessThanOrEqual(lanes.halfWidth + 0.001);
          expect(Math.abs(slot.z) + measureHalfDepth(slot)).toBeLessThanOrEqual(bounds.halfDepth);
          expect(Math.abs(slot.z) - measureHalfDepth(slot)).toBeGreaterThan(0.3);
        }
      }
    },
  );

  it("leaves an even gap between wrapped rows", () => {
    const slots = computeArenaRowSlots({
      side: Side.Viewer,
      lanes,
      arrangement: buildCrowdedArrangement({ digimonCount: 12, supportCount: 2 }),
      isSuspended: NEVER_SUSPENDED,
    });
    const depths = [...new Set(slots.map((slot) => slot.z))];
    const length = slots[0]!.width * CARD_DIMENSIONS.height;
    const gaps = depths.slice(1).map((depth, index) => depth - depths[index]! - length);
    expect(gaps).toHaveLength(2);
    expect(gaps[0]).toBeCloseTo(gaps[1]!);
    expect(gaps[0]).toBeGreaterThan(slots[0]!.width * 0.3);
  });

  it("keeps one row per lane when wrapping is off", () => {
    const slots = computeArenaRowSlots({
      side: Side.Viewer,
      lanes,
      arrangement: buildCrowdedArrangement({ digimonCount: 12, supportCount: 2 }),
      isSuspended: NEVER_SUSPENDED,
      wrapsCrowdedRows: false,
    });
    expect([...new Set(slots.map((slot) => slot.z))]).toEqual([lanes.digimonDepth, lanes.supportDepth]);
    expectCardsApart(slots);
  });

  it("keeps crowded cards off the piles beside and behind the field", () => {
    for (const side of [Side.Viewer, Side.Opponent]) {
      const slots = computeArenaRowSlots({
        side,
        lanes,
        arrangement: buildCrowdedArrangement({ digimonCount: 14, supportCount: 14 }),
        isSuspended: () => true,
      });
      for (const { x, z } of Object.values(zones)) {
        for (const slot of slots) {
          const isClear =
            Math.abs(slot.x - x) >= measureHalfWidth(slot) + ARENA_PILE_CARD_WIDTH / 2 ||
            Math.abs(slot.z - z) >= measureHalfDepth(slot) + (ARENA_PILE_CARD_WIDTH * CARD_DIMENSIONS.height) / 2;
          expect(isClear).toBe(true);
        }
      }
    }
  });

  it("keeps the same rows when the Digimon suspend", () => {
    const arrangement = buildCrowdedArrangement({ digimonCount: 8, supportCount: 2 });
    const listRows = (isSuspended: () => boolean) => {
      const slots = computeArenaRowSlots({ side: Side.Viewer, lanes, arrangement, isSuspended });
      const depths = [...new Set(slots.map((slot) => slot.z))];
      return slots.map((slot) => depths.indexOf(slot.z));
    };
    expect(listRows(() => true)).toEqual(listRows(NEVER_SUSPENDED));
  });

  it("keeps evolution sources and suspended cards on columns", () => {
    const slots = computeArenaRowSlots({
      side: Side.Viewer,
      lanes,
      arrangement: { digimon: [buildPermanent("e0", 3), buildPermanent("e1", 3), buildPermanent("e2")], support: [] },
      isSuspended: (permanent) => permanent.permanentId === "e2",
    });
    expect(slots.map((slot) => slot.column)).toEqual([1, 2, 3]);
  });
});

describe.each(LAYOUTS)("computeArenaRowSlots with one lane on the $name layout", ({ lanes: twoLanes }) => {
  const lanes = resolveArenaLanes(twoLanes, BattleLanes.One);

  it("puts Tamers and Options after the Digimon in one lane between the two lane depths", () => {
    const slots = computeArenaRowSlots({
      side: Side.Viewer,
      lanes,
      arrangement: {
        digimon: buildPermanents("d", 2),
        support: buildPermanents("s", 2).map((permanent) => ({ key: permanent.permanentId, members: [permanent] })),
      },
      isSuspended: NEVER_SUSPENDED,
    });

    const depth = (twoLanes.digimonDepth + twoLanes.supportDepth) / 2;
    expect(slots.map((slot) => slot.fieldKey)).toEqual(["d0", "d1", "s0", "s1"]);
    expect(slots.every((slot) => slot.z === depth)).toBe(true);
    expect(slots.map((slot) => slot.column)).toEqual([0, 1, 2, 3]);
  });

  it("wraps a crowded single lane into two rows that keep the Digimon first", () => {
    const slots = computeArenaRowSlots({
      side: Side.Opponent,
      lanes,
      arrangement: buildCrowdedArrangement({ digimonCount: 6, supportCount: 4 }),
      isSuspended: NEVER_SUSPENDED,
    });

    const depths = [...new Set(slots.map((slot) => slot.z))];
    expect(depths).toHaveLength(2);
    expect(Math.abs(depths[0]!)).toBeLessThan(Math.abs(depths[1]!));
    expect(slots.filter((slot) => slot.z === depths[0]).map((slot) => slot.fieldKey)).toEqual([
      "d0",
      "d1",
      "d2",
      "d3",
      "d4",
    ]);
    expect(slots.every((slot) => slot.width >= ARENA_ROW_LAYOUT.readableCardWidth)).toBe(true);
    expectCardsApart(slots);
  });
});
