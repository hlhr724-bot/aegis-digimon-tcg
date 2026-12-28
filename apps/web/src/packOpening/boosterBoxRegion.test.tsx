// @vitest-environment jsdom
import { cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act } from "react";
import { BoosterRegion } from "@aegis/shared/packOpening/BoosterRegion";
import { BoxHit } from "@aegis/shared/packOpening/BoxHit";
import { I18nProvider } from "@/i18n/I18nProvider";
import { BOOSTER_PROGRESS_KEY, type BoosterBox } from "@/packOpening/BoosterProgress";
import { CollectionBoosters } from "@/packOpening/boosterTab/CollectionBoosters";
import { readBoosterProgress } from "@/packOpening/readBoosterProgress";
import { useSoloPackOpeningSource } from "@/packOpening/useSoloPackOpeningSource";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

function saveBox(activeBox: unknown) {
  localStorage.setItem(BOOSTER_PROGRESS_KEY, JSON.stringify({ version: 2, activeBox }));
}

function createPack(size: number) {
  return { openedAt: 1, cards: Array.from({ length: size }, () => ({ cardId: "BT12-001" })) };
}

function renderBoosters() {
  render(
    <I18nProvider>
      <CollectionBoosters onOpen={vi.fn<() => void>()} />
    </I18nProvider>,
  );
}

function openAll(source: { current: ReturnType<typeof useSoloPackOpeningSource> }, setId: string, count: number) {
  let packs: ReturnType<typeof source.current.drawPacks> = [];
  act(() => {
    packs = source.current.drawPacks({ setId, count });
  });
  return packs;
}

it("continues a box saved before regions existed as an English box", () => {
  const box: BoosterBox = {
    setId: "BT12",
    hits: Array.from({ length: 24 }, () => BoxHit.RARE.value),
    packs: [createPack(12)],
  };
  saveBox(box);
  expect(readBoosterProgress().activeBox).toEqual(box);
  const { result } = renderHook(useSoloPackOpeningSource);
  expect(result.current.totalPacks).toBe(24);
  expect(openAll(result, "BT12", 23).every((pack) => pack.length === 12)).toBe(true);
  expect(readBoosterProgress().activeBox?.packs).toHaveLength(24);

  cleanup();
  renderBoosters();
  expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Box region" }).value).toBe("English/world");
});

it.each([
  { setId: "BT12", region: BoosterRegion.JAPAN.value, packs: 24, cards: 6 },
  { setId: "EX5", region: BoosterRegion.JAPAN.value, packs: 12, cards: 12 },
  { setId: "BT24", region: BoosterRegion.CHINA.value, packs: 24, cards: 6 },
])("opens a full $region $setId box and keeps its region for the next box", ({ setId, region, packs, cards }) => {
  saveBox({ setId, region, packs: [] });
  const { result } = renderHook(useSoloPackOpeningSource);
  expect(result.current).toMatchObject({ totalPacks: packs, cardsPerPack: cards });
  expect(openAll(result, setId, packs + 1)).toEqual([]);
  const drawn = openAll(result, setId, packs);
  expect(drawn).toHaveLength(packs);
  expect(drawn.every((pack) => pack.length === cards)).toBe(true);
  expect(readBoosterProgress()).toEqual(result.current.progress);
  act(() => result.current.startNextBox(setId));
  expect(readBoosterProgress().activeBox).toEqual({ setId, region, packs: [] });
});

it("falls back to English when the next set has no box for the region", () => {
  saveBox({ setId: "BT12", region: BoosterRegion.JAPAN.value, packs: [] });
  const { result } = renderHook(useSoloPackOpeningSource);
  act(() => result.current.startBox("BT18-19"));
  expect(readBoosterProgress().activeBox?.region).toBe(BoosterRegion.WORLD.value);
});

it.each([
  { setId: "BT12", region: "Atlantis", packs: [] },
  { setId: "BT12", region: BoosterRegion.CHINA.value, packs: [] },
  { setId: "BT12", region: BoosterRegion.JAPAN.value, packs: [createPack(12)] },
  { setId: "EX5", region: BoosterRegion.JAPAN.value, packs: Array.from({ length: 13 }, () => createPack(12)) },
])("rejects a saved box that does not fit its region %#", (box) => {
  saveBox(box);
  expect(readBoosterProgress().activeBox).toBeNull();
});

it("chooses the region before opening a box and shows its contents, limits and sources", () => {
  saveBox({ setId: "BT24", packs: [createPack(12)] });
  renderBoosters();
  expect(screen.getByText("12 cards per pack")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Odds per pack" })).toBeTruthy();

  fireEvent.change(screen.getByRole("combobox", { name: "Box region" }), { target: { value: "Japan" } });
  expect(screen.getByText("6 cards per pack")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Estimated box contents" })).toBeTruthy();
  expect(screen.getByText("About 3.5 per box")).toBeTruthy();
  expect(screen.getByText(/Bandai publishes no Japanese rates/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "digimoncard.com" }).getAttribute("href")).toBe(
    "https://digimoncard.com/products/pack/ver24/",
  );
  expect(readBoosterProgress().activeBox?.packs).toHaveLength(1);

  fireEvent.click(screen.getByRole("button", { name: "Open packs" }));
  expect(readBoosterProgress().activeBox).toEqual({ setId: "BT24", region: "Japan", packs: [] });
});

it("disables regions without box data for the chosen set", () => {
  saveBox({ setId: "BT12", region: BoosterRegion.JAPAN.value, packs: [] });
  renderBoosters();
  const china = screen.getByRole<HTMLOptionElement>("option", { name: /^China.*no box data for this set$/ });
  expect(china.disabled).toBe(true);
  expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Box region" }).value).toBe("Japan");
});
