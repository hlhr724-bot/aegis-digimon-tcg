import { describe, expect, it } from "vitest";
import { BOOSTER_PACK_COMMON_SLOTS, BOOSTER_PACK_UNCOMMON_SLOTS } from "@aegis/shared/packOpening/BoosterPackSlots";
import { BoosterRegion } from "@aegis/shared/packOpening/BoosterRegion";
import { getBoosterBoxModel } from "@aegis/shared/packOpening/getBoosterBoxModel";
import { BoosterOddsKind } from "@/packOpening/boosterTab/BoosterOddsKind";
import { listBoosterOdds } from "@/packOpening/boosterTab/listBoosterOdds";
import { listBoosterSets } from "@/packOpening/listBoosterSets";

function findSet(setId: string) {
  const boosterSet = listBoosterSets().find((set) => set.setId === setId);
  if (!boosterSet) {
    throw new Error(`Missing booster set ${setId}`);
  }
  return boosterSet;
}

function listRegionOdds(setId: string, region: BoosterRegion = BoosterRegion.WORLD.value) {
  return listBoosterOdds({ setId, cards: findSet(setId).cards, model: getBoosterBoxModel({ setId, region })! });
}

function listPerBox(setId: string, region: BoosterRegion) {
  return Object.fromEntries(
    listRegionOdds(setId, region).flatMap((odds) =>
      "perBox" in odds ? [[odds.kind.value, Number(odds.perBox.toFixed(2))]] : [],
    ),
  );
}

describe("booster odds", () => {
  it("lists the fixed pack slots before the box hit rates", () => {
    const odds = listRegionOdds("BT12");

    expect(odds.slice(0, 3)).toEqual([
      { kind: BoosterOddsKind.COMMON, slotsPerPack: BOOSTER_PACK_COMMON_SLOTS, isMinimum: false },
      { kind: BoosterOddsKind.UNCOMMON, slotsPerPack: BOOSTER_PACK_UNCOMMON_SLOTS, isMinimum: false },
      { kind: BoosterOddsKind.RARE, slotsPerPack: 1, isMinimum: true },
    ]);
    expect(odds.find((entry) => entry.kind === BoosterOddsKind.SUPER_RARE)).toEqual({
      kind: BoosterOddsKind.SUPER_RARE,
      perBox: 7,
    });
  });

  it("shows ultimate rares only for sets that print them", () => {
    expect(listRegionOdds("BT25").some((entry) => entry.kind === BoosterOddsKind.ULTRA_RARE)).toBe(true);
    expect(listRegionOdds("BT12").some((entry) => entry.kind === BoosterOddsKind.ULTRA_RARE)).toBe(false);
  });

  it("lists the per-box contents of each region", () => {
    expect(listPerBox("BT26", BoosterRegion.WORLD.value)).toEqual({ SR: 7, UR: 2, SEC: 0.5, AA: 1.5 });
    expect(listPerBox("BT26", BoosterRegion.JAPAN.value)).toEqual({ R: 18, SR: 3.5, UR: 1.5, SEC: 0.33, AA: 0.67 });
    expect(listPerBox("BT26", BoosterRegion.CHINA.value)).toEqual({ R: 18.5, SR: 3.5, UR: 1, SEC: 0.33, AA: 0.67 });
    expect(listPerBox("EX13", BoosterRegion.CHINA.value)).toEqual({ R: 18.3, SR: 3, UR: 1, SEC: 0.33, AA: 1.37 });
    expect(listPerBox("EX1", BoosterRegion.JAPAN.value)).toEqual({ SR: 3, SEC: 0.29, AA: 1 });
  });
});
