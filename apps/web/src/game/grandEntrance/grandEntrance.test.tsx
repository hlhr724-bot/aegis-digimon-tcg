// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SetStateAction } from "react";
import { eventAnimationMs } from "@aegis/shared/protocol/animationPause";
import { createAnimationQueue, type AnimationQueueMode } from "@/game/animationQueue";
import { getGrandEntranceTimings } from "@/game/grandEntrance/getGrandEntranceTimings";
import { grandEntrancePixelsPreference } from "@/game/grandEntrance/grandEntrancePixelsPreference";
import { grandEntrancePreference } from "@/game/grandEntrance/grandEntrancePreference";
import { GrandEntranceStage } from "@/game/grandEntrance/GrandEntranceStage";
import { isGrandEntrance } from "@/game/grandEntrance/isGrandEntrance";
import { zoneChangeStep } from "@/game/match/steps/zoneChangeStep";
import { EFFECT_SPEEDS, setEffectSpeed } from "@/game/pacing";
import { ArenaBoardSettings } from "@/game/screen/layout/ArenaBoardSettings";
import type { ZoneShowcase as ZoneShowcaseModel } from "@/game/showcases";
import { SHOWCASE_TOTAL_MS, TIMINGS } from "@/game/timings";
import { ZoneShowcase } from "@/game/ZoneShowcase";
import { motionPreference } from "@/design/motion/motionPreference";
import { MotionMode } from "@/design/motion/MotionMode";
import { I18nProvider } from "@/i18n/I18nProvider";

const WARGREYMON: ZoneShowcaseModel = {
  key: 1,
  cardId: "ST1-11",
  seat: 0,
  mine: true,
  kind: "play",
  color: "Red",
  permanentId: "p-1",
};

function enter(mode: AnimationQueueMode = "live", followedBy?: ZoneShowcaseModel) {
  let showcase: ZoneShowcaseModel | null = null;
  const queue = createAnimationQueue({ mode });
  for (const arrival of followedBy ? [WARGREYMON, followedBy] : [WARGREYMON]) {
    const { key, permanentId = "" } = arrival;
    queue.enqueue(
      zoneChangeStep({
        queue,
        presentationBatchRef: { current: undefined },
        enqueuePhaseOrderRef: { current: undefined },
        setPendingPermanentIds: () => undefined,
        setPermanentBursts: () => undefined,
        setZoneShowcase: (next: SetStateAction<ZoneShowcaseModel | null>) => {
          showcase = typeof next === "function" ? next(showcase) : next;
        },
        key,
        showcase: arrival,
        burst: { key, permanentId, seat: 0, variant: "play", color: "Red", inBreeding: false },
        track: `centerStage-effect-${key}`,
      }),
    );
  }
  return { queue, read: () => showcase as ZoneShowcaseModel | null };
}

function addBoard() {
  const board = document.createElement("div");
  board.className = "game-board";
  document.body.append(board);
  return board;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  grandEntrancePreference.setEnabled(true);
  grandEntrancePixelsPreference.setEnabled(true);
  setEffectSpeed("normal");
  motionPreference.setMode(MotionMode.SYSTEM.value);
  document.body.replaceChildren();
});

it.each([
  { cardId: "ST1-08", description: "a level 5 Digimon", grand: false },
  { cardId: "ST1-11", description: "a level 6 Digimon", grand: true },
  { cardId: "BT5-086", description: "a level 7 Digimon", grand: true },
  { cardId: "ST1-12", description: "a Tamer", grand: false },
  { cardId: "ST1-16", description: "an Option", grand: false },
])("counts $description as a grand entrance: $grand", ({ cardId, grand }) => {
  expect(isGrandEntrance(cardId)).toBe(grand);
});

it("names the Digimon and its level", () => {
  render(
    <I18nProvider>
      <ZoneShowcase showcase={{ ...WARGREYMON, stage: GrandEntranceStage.ARRIVING.value }} />
    </I18nProvider>,
  );
  expect(screen.getByText("WarGreymon").tagName).toBe("STRONG");
  expect(screen.getByText("Lv.6")).toBeTruthy();
});

it("stays inside the clock pause the server grants at every Effect speed", () => {
  for (const speed of EFFECT_SPEEDS) {
    setEffectSpeed(speed);
    for (const seat of [0, 1] as const) {
      const spent = getGrandEntranceTimings({ mine: seat === 0 }).total + TIMINGS.cardBurst;
      expect(spent).toBeLessThanOrEqual(eventAnimationMs({ kind: "cardPlayed", seat }, 0, speed));
      expect(TIMINGS.grandEntranceImpact).toBeLessThanOrEqual(TIMINGS.cardBurst);
    }
  }
});

describe("arrival of a level 6 Digimon", () => {
  it("shows the card, lands it and clears the impact", async () => {
    const entrance = enter();
    await vi.advanceTimersByTimeAsync(getGrandEntranceTimings(WARGREYMON).total - 1);
    expect(entrance.read()?.stage).toBe(GrandEntranceStage.ARRIVING.value);
    await vi.advanceTimersByTimeAsync(17);
    expect(entrance.read()?.stage).toBe(GrandEntranceStage.LANDED.value);
    await vi.advanceTimersByTimeAsync(TIMINGS.grandEntranceImpact);
    expect(entrance.read()).toBeNull();
  });

  it("lands at once when the player presses the board", async () => {
    const board = addBoard();
    const entrance = enter();
    await vi.advanceTimersByTimeAsync(100);
    fireEvent.pointerDown(document.body);
    await vi.advanceTimersByTimeAsync(0);
    expect(entrance.read()?.stage).toBe(GrandEntranceStage.ARRIVING.value);
    fireEvent.pointerDown(board);
    await vi.advanceTimersByTimeAsync(16);
    expect(entrance.read()?.stage).toBe(GrandEntranceStage.LANDED.value);
  });

  it("leaves the stage to the next card of the same effect", async () => {
    const agumon: ZoneShowcaseModel = { ...WARGREYMON, key: 2, cardId: "BT1-010", permanentId: "p-2" };
    const entrance = enter("live", agumon);
    await vi.advanceTimersByTimeAsync(getGrandEntranceTimings(WARGREYMON).total + 17);
    expect(entrance.read()).toEqual(agumon);
    await vi.advanceTimersByTimeAsync(TIMINGS.grandEntranceImpact);
    expect(entrance.read()).toEqual(agumon);
  });

  it.each(["Enter", " ", "Escape"])("lands at once on the key %j when nothing has focus", async (key) => {
    const entrance = enter();
    await vi.advanceTimersByTimeAsync(100);
    fireEvent.keyDown(document.body, { key });
    await vi.advanceTimersByTimeAsync(16);
    expect(entrance.read()?.stage).toBe(GrandEntranceStage.LANDED.value);
  });

  it("ignores navigation, held keys and typing", async () => {
    const board = addBoard();
    const chat = document.createElement("textarea");
    board.append(chat);
    const entrance = enter();
    await vi.advanceTimersByTimeAsync(100);
    fireEvent.keyDown(board, { key: "Tab" });
    fireEvent.keyDown(board, { key: "Shift" });
    fireEvent.keyDown(document.body, { key: "Enter", repeat: true });
    fireEvent.keyDown(chat, { key: "Enter" });
    await vi.advanceTimersByTimeAsync(16);
    expect(entrance.read()?.stage).toBe(GrandEntranceStage.ARRIVING.value);
  });

  it("enters like any other Digimon once the player turns the setting off", async () => {
    render(
      <I18nProvider>
        <ArenaBoardSettings />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("switch", { name: /^Grand entrances/, checked: true }));
    expect(localStorage.getItem("aegis.grand-entrance.enabled")).toBe("false");
    const entrance = enter();
    await vi.advanceTimersByTimeAsync(SHOWCASE_TOTAL_MS - 1);
    expect(entrance.read()).toEqual(WARGREYMON);
    await vi.advanceTimersByTimeAsync(1);
    expect(entrance.read()).toBeNull();
  });

  it("offers the pixel render only with grand entrances on, and plays without pixels when it is off", () => {
    const settings = render(
      <I18nProvider>
        <ArenaBoardSettings />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("switch", { name: /^Pixel render/, checked: true }));
    expect(localStorage.getItem("aegis.grand-entrance.pixels")).toBe("false");
    fireEvent.click(screen.getByRole("switch", { name: /^Grand entrances/, checked: true }));
    expect(screen.queryByRole("switch", { name: /^Pixel render/ })).toBeNull();
    settings.unmount();

    const { container } = render(
      <I18nProvider>
        <ZoneShowcase showcase={{ ...WARGREYMON, stage: GrandEntranceStage.ARRIVING.value }} />
      </I18nProvider>,
    );
    expect(container.querySelector('[data-pixels="off"]')).toBeTruthy();
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("dismisses the still card when the player presses the board", async () => {
    motionPreference.setMode(MotionMode.REDUCED.value);
    const board = addBoard();
    const entrance = enter("drain");
    await vi.advanceTimersByTimeAsync(100);
    expect(entrance.read()?.stage).toBe(GrandEntranceStage.CALM.value);
    fireEvent.pointerDown(board);
    await vi.advanceTimersByTimeAsync(0);
    expect(entrance.read()).toBeNull();
  });

  it("shows a still card that holds no prompt under reduced motion", async () => {
    motionPreference.setMode(MotionMode.REDUCED.value);
    const entrance = enter("drain");
    await vi.advanceTimersByTimeAsync(0);
    expect(entrance.read()?.stage).toBe(GrandEntranceStage.CALM.value);
    expect(entrance.queue.hasPendingStep((step) => step.blocksDecision !== false)).toBe(false);
    await vi.advanceTimersByTimeAsync(TIMINGS.grandEntranceCalm);
    expect(entrance.read()).toBeNull();
  });
});
