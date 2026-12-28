import { arenaAppearancePreference } from "@/design/arenaAppearance/arenaAppearancePreference";
import { ArenaUiScale } from "@/design/arenaAppearance/ArenaUiScale";
// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { FieldLayout } from "../../../design/fieldLayout";
import { BattleLanes, setBattleLanes } from "../../../design/battleLanes";
import { PORTRAIT_ARENA_QUERY, SIDELINE_ARENA_QUERY, SHORT_BOARD_QUERY } from "../queries";
import { useArenaLayout } from "./useArenaLayout";

const viewport = vi.hoisted(() => ({
  queries: new Set<string>(),
  drawn: 65,
  heightFitted: 76,
  beside: 65,
  fieldLayout: "organized" as FieldLayout,
}));
vi.mock("../../../design/useMediaQuery", () => ({
  COARSE_POINTER_QUERY: "(pointer: coarse)",
  useMediaQuery: (query: string) => viewport.queries.has(query),
}));
vi.mock("../../../design/fieldLayout", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../design/fieldLayout")>()),
  useFieldLayout: () => viewport.fieldLayout,
}));
vi.mock("../layout/fieldCardWidth", () => ({
  useFieldCardWidth: () => ({
    heightFitted: viewport.heightFitted,
    drawn: viewport.drawn,
    beside: viewport.beside,
  }),
}));

afterEach(() => {
  cleanup();
  arenaAppearancePreference.resetAppearance();
  viewport.queries.clear();
  viewport.drawn = 65;
  viewport.heightFitted = 76;
  viewport.beside = 65;
  viewport.fieldLayout = FieldLayout.Organized;
});

it("lets portrait battlefield cards grow beyond auxiliary piles while raising fits its strip", () => {
  viewport.queries.add(PORTRAIT_ARENA_QUERY);
  viewport.queries.add(SHORT_BOARD_QUERY);
  viewport.queries.add("(max-width: 1023px) and (orientation: portrait) and (height < 650px)");
  const { result } = renderHook(useArenaLayout);
  expect(result.current.arenaPermanentWidth).toBe(76);
  expect(result.current.arenaPileWidth).toBe(36);
  expect(result.current.arenaRaisingWidth).toBe(40);
  expect(result.current.handCardWidth).toBe(52);
});

it("gives a phone's raising slot more room than its egg pile with one or two lanes", () => {
  viewport.queries.add(PORTRAIT_ARENA_QUERY);
  viewport.queries.add("(max-width: 599px) and (orientation: portrait)");
  viewport.queries.add(
    "(max-width: 1023px) and (orientation: portrait) and (min-height: 650px) and (max-height: 759px)",
  );
  try {
    setBattleLanes(BattleLanes.Two);
    const twoLanes = renderHook(useArenaLayout);
    expect(twoLanes.result.current.arenaRaisingWidth).toBe(48);
    expect(twoLanes.result.current.arenaPileWidth).toBe(36);
    twoLanes.unmount();
    setBattleLanes(BattleLanes.One);
    const oneLane = renderHook(useArenaLayout);
    expect(oneLane.result.current.arenaRaisingWidth).toBe(60);
  } finally {
    setBattleLanes(BattleLanes.Two);
  }
});

it("sizes classic desktop deck and trash like the eggs and security beside them", () => {
  viewport.fieldLayout = FieldLayout.Classic;
  viewport.queries.add(SIDELINE_ARENA_QUERY);
  viewport.queries.add("(min-width: 1920px) and (min-height: 1100px)");
  const { result } = renderHook(useArenaLayout);
  expect(result.current.arenaPermanentWidth).toBe(192);
  expect(result.current.arenaPileWidth).toBe(112);
  expect(result.current.arenaRaisingWidth).toBe(112);
  expect(result.current.arenaSidelineBasisWidth).toBe(112);
});

it("preserves shared battlefield and raising sizing on a desktop sideline board", () => {
  viewport.queries.add(SIDELINE_ARENA_QUERY);
  viewport.queries.add("(height < 950px)");
  const { result } = renderHook(useArenaLayout);
  expect(result.current.arenaPermanentWidth).toBe(124);
  expect(result.current.arenaRaisingWidth).toBe(viewport.heightFitted);
  expect(result.current.arenaPileWidth).toBe(viewport.heightFitted);
});

it("keeps a short desktop's picked field width and sizes its piles from the field", () => {
  viewport.queries.add(SHORT_BOARD_QUERY);
  const { result } = renderHook(useArenaLayout);
  expect(result.current.arenaPermanentWidth).toBe(88);
  expect(result.current.arenaPileWidth).toBe(viewport.heightFitted);
  expect(result.current.arenaRaisingWidth).toBe(viewport.heightFitted);
});

it("keeps piles touch-sized when the field cards are small", () => {
  viewport.queries.add(SHORT_BOARD_QUERY);
  viewport.heightFitted = 30;
  const { result } = renderHook(useArenaLayout);
  expect(result.current.arenaPileWidth).toBe(44);
});

it("keeps raising and security at the arena's size when one battle lane grows its cards", () => {
  viewport.queries.add(SIDELINE_ARENA_QUERY);
  viewport.queries.add("(height < 950px)");
  viewport.drawn = 120;
  viewport.heightFitted = 87;
  viewport.beside = 87;
  const { result } = renderHook(useArenaLayout);
  expect(result.current.arenaPermanentWidth).toBe(124);
  expect(result.current.arenaRaisingWidth).toBe(87);
  expect(result.current.arenaSidelineBasisWidth).toBe(87);
});

it.each([
  [["(min-width: 1920px) and (min-height: 1100px)"], 192, 112],
  [["(min-width: 1920px) and (min-height: 1100px)", "(min-width: 2560px) and (min-height: 1600px)"], 256, 156],
])("#5033/#4927 grows field cards on a spacious desktop: %s", (queries, width, handWidth) => {
  viewport.queries.add(SIDELINE_ARENA_QUERY);
  for (const query of queries) viewport.queries.add(query);
  const { result } = renderHook(useArenaLayout);
  expect(result.current.arenaPermanentWidth).toBe(width);
  expect(result.current.handCardWidth).toBe(handWidth);
});

it("grows the hand on a spacious desktop when one lane leaves the field its height", () => {
  viewport.queries.add("(min-width: 1920px) and (min-height: 1100px)");
  try {
    setBattleLanes(BattleLanes.One);
    const { result } = renderHook(useArenaLayout);
    expect(result.current.handCardWidth).toBe(156);
  } finally {
    setBattleLanes(BattleLanes.Two);
  }
});

it.each([
  ["(height < 875px)", 112],
  ["(height < 950px)", 112],
])("keeps the hand from taking the height stacked lanes need: %s", (query, handWidth) => {
  viewport.queries.add(query);
  const { result } = renderHook(useArenaLayout);
  expect(result.current.handCardWidth).toBe(handWidth);
});

it("shrinks desktop cards at the small scale", () => {
  const { result, rerender } = renderHook(useArenaLayout);
  const standard = result.current;
  arenaAppearancePreference.setAppearance({
    ...arenaAppearancePreference.getAppearance(),
    scale: ArenaUiScale.SMALL.value,
  });
  rerender();
  expect(result.current.arenaPermanentWidth).toBe(Math.round(standard.arenaPermanentWidth * 0.85));
  expect(result.current.handCardWidth).toBe(Math.round(standard.handCardWidth * 0.85));
});

it("keeps the exposed part of a covered hand card at the small scale", () => {
  viewport.queries.add(PORTRAIT_ARENA_QUERY);
  const { result, rerender } = renderHook(useArenaLayout);
  const standard = result.current;
  arenaAppearancePreference.setAppearance({
    ...arenaAppearancePreference.getAppearance(),
    scale: ArenaUiScale.SMALL.value,
  });
  rerender();
  expect(result.current.handMinExposure).toBe(standard.handMinExposure);
});

it("enlarges actual field, piles, raising and hand dimensions while preserving viewport layout", () => {
  viewport.queries.add(PORTRAIT_ARENA_QUERY);
  const { result, rerender } = renderHook(useArenaLayout);
  const standard = result.current;
  arenaAppearancePreference.setAppearance({
    ...arenaAppearancePreference.getAppearance(),
    scale: ArenaUiScale.LARGER.value,
  });
  rerender();
  expect(result.current.arenaPermanentWidth).toBe(Math.round(standard.arenaPermanentWidth * 1.3));
  expect(result.current.arenaPileWidth).toBe(Math.round(standard.arenaPileWidth * 1.3));
  expect(result.current.arenaRaisingWidth).toBe(Math.round(standard.arenaRaisingWidth * 1.3));
  expect(result.current.handCardWidth).toBe(Math.round(standard.handCardWidth * 1.3));
  expect(result.current.portraitArena).toBe(true);
});
