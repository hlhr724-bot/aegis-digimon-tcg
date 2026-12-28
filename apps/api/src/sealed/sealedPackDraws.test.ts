import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { drawBoosterPack } from "@aegis/shared/packOpening/drawBoosterPack";
import { getBoosterProductPool } from "@aegis/shared/packOpening/getBoosterProductPool";
import { listSealedProducts } from "@aegis/shared/sealed/listSealedProducts";

it("keeps every sealed and draft pack identical for the same random sequence", () => {
  const draws = listSealedProducts({ asOf: "2026-11-05" }).map((product) => {
    const cards = getBoosterProductPool(product);
    let state = 42;
    function random() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    }
    const packs = Array.from({ length: 24 }, () => drawBoosterPack({ setId: product.value, cards, random }));
    return [product.value, packs.map((pack) => pack.map(({ cardId, artId }) => artId ?? cardId)), state];
  });
  expect(draws).toHaveLength(37);
  expect(createHash("sha256").update(JSON.stringify(draws)).digest("hex")).toBe(
    "c9611da23649ba8bed164723dec675eb1e98ae3ab59a28a237a8d7ec71b95397",
  );
});
