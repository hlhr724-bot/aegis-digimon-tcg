import { expect, it } from "vitest";
import { BoosterRegion } from "@aegis/shared/packOpening/BoosterRegion";
import { BoxHit } from "@aegis/shared/packOpening/BoxHit";
import { countBoosterPackCards } from "@aegis/shared/packOpening/countBoosterPackCards";
import { drawBoosterPack } from "@aegis/shared/packOpening/drawBoosterPack";
import { getBoosterBoxModel } from "@aegis/shared/packOpening/getBoosterBoxModel";
import { listBoosterSets } from "@/packOpening/listBoosterSets";
import { planBoosterBox } from "@/packOpening/planBoosterBox";

function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

it("keeps English box plans identical for the same random sequence", () => {
  const plans = ["BT12", "BT26", "EX13", "EX5"].map((setId) => {
    const { cards } = listBoosterSets().find((set) => set.setId === setId)!;
    return planBoosterBox({ setId, cards, random: createRandom(7) }).join(" ");
  });
  expect(plans).toEqual([
    "R R SR SR AA R SR R R SR R R R R SR SR R R R R SR R AA R",
    "R SR R R SR AA UR UR R R SR R SR R SR R SR R R R R SR R AA",
    "R SR R R SR AA UR AA R R UR R SR R SR R SR R R R R SR R AA",
    "R R SR SR AA R AA R R SR R R R R SR SR R R R R SR R AA R",
  ]);
});

const { JAPAN, CHINA } = BoosterRegion;
const BOX_COUNT = 1200;

it.each([
  { setId: "BT12", region: JAPAN.value, packs: 24, SR: [3, 4], UR: [0, 0], SEC: [0, 1], AA: [0, 1], premium: [1, 1] },
  { setId: "BT26", region: JAPAN.value, packs: 24, SR: [3, 4], UR: [1, 2], SEC: [0, 1], AA: [0, 1], premium: [1, 1] },
  { setId: "EX13", region: JAPAN.value, packs: 24, SR: [3, 3], UR: [1, 1], SEC: [0, 1], AA: [1, 2], premium: [1, 3] },
  { setId: "EX5", region: JAPAN.value, packs: 12, SR: [3, 3], UR: [0, 0], SEC: [0, 1], AA: [1, 1], premium: [1, 2] },
  { setId: "BT24", region: CHINA.value, packs: 24, SR: [3, 4], UR: [0, 0], SEC: [0, 1], AA: [0, 1], premium: [1, 1] },
  { setId: "EX13", region: CHINA.value, packs: 24, SR: [3, 3], UR: [1, 1], SEC: [0, 1], AA: [0, 2], premium: [1, 2] },
])(
  "keeps every $region $setId box within its caps and on its average",
  ({ setId, region, packs, premium, ...caps }) => {
    const { cards } = listBoosterSets().find((set) => set.setId === setId)!;
    const model = getBoosterBoxModel({ setId, region })!;
    const random = createRandom(11);
    const totals = { SR: 0, UR: 0, SEC: 0, AA: 0 };
    const kinds = ["SR", "UR", "SEC", "AA"] as const;
    const seenPremium = new Set<number>();
    for (let box = 0; box < BOX_COUNT; box += 1) {
      const hits = planBoosterBox({ setId, region, cards, random });
      expect(hits).toHaveLength(packs);
      const counts = Object.fromEntries(
        kinds.map((kind) => [kind, hits.filter((hit) => hit === kind).length]),
      ) as typeof totals;
      for (const kind of kinds) {
        const [minimum, maximum] = caps[kind];
        expect(counts[kind]).toBeGreaterThanOrEqual(minimum!);
        expect(counts[kind]).toBeLessThanOrEqual(maximum!);
        totals[kind] += counts[kind];
      }
      seenPremium.add(counts.SEC + counts.AA);
    }
    expect(Math.min(...seenPremium)).toBe(premium[0]);
    expect(Math.max(...seenPremium)).toBe(premium[1]);
    expect(Math.abs(totals.SR / BOX_COUNT - model.superRare)).toBeLessThan(0.05);
    expect(Math.abs(totals.SEC / BOX_COUNT - model.secretRare)).toBeLessThan(0.05);
    expect(Math.abs(totals.AA / BOX_COUNT - model.alternateArt)).toBeLessThan(0.05);
  },
);

it.each([
  { setId: "BT24", region: JAPAN.value, rarities: ["C", "C", "C", "C", "U", "SR"] },
  { setId: "BT24", region: CHINA.value, rarities: ["C", "C", "C", "C", "U", "SR"] },
  { setId: "EX5", region: JAPAN.value, rarities: ["C", "C", "C", "C", "C", "C", "C", "C", "U", "U", "R", "SR"] },
])("draws $region $setId packs with their regional layout", ({ setId, region, rarities }) => {
  const { cards } = listBoosterSets().find((set) => set.setId === setId)!;
  const { layout } = getBoosterBoxModel({ setId, region })!;
  const pack = drawBoosterPack({ setId, cards, random: createRandom(3), hit: BoxHit.SUPER_RARE.value, layout });
  expect(pack.map((card) => card.rarity)).toEqual(rarities);
  expect(countBoosterPackCards(layout)).toBe(rarities.length);
});

it("offers a region only for sets with sourced box contents", () => {
  const listSetIds = (region: BoosterRegion) =>
    listBoosterSets()
      .map((set) => set.setId)
      .filter((setId) => getBoosterBoxModel({ setId, region }));
  const combined = ["BT19-20", "BT18-19", "BT01-03-V1.5", "BT01-03-V1"];
  expect(
    listBoosterSets()
      .map((set) => set.setId)
      .filter((setId) => !listSetIds(JAPAN.value).includes(setId)),
  ).toEqual(combined);
  expect(listSetIds(CHINA.value).sort()).toEqual(
    ["BT21", "BT22", "BT23", "BT24", "BT25", "BT26", "EX9", "EX10", "EX11", "EX12", "EX13"].sort(),
  );
  expect(getBoosterBoxModel({ setId: "constructor", region: CHINA.value })).toBeUndefined();
});
