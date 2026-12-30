// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useUnansweredPromptReport } from "@/game/useUnansweredPromptReport";

const { promptUnanswered } = vi.hoisted(() => ({ promptUnanswered: vi.fn<(report: object) => void>() }));
vi.mock("@/diagnostics/webSentry", () => ({ webSentry: { promptUnanswered } }));

const prompt = { decisionId: "discard", kind: "selectCards" };
const received = { prompt, received: true, heldByAnimation: false };

function showSurface(className: string, left = 0) {
  const surface = document.createElement("section");
  surface.className = className;
  surface.getBoundingClientRect = () => new DOMRect(left, 0, 300, 200);
  document.body.append(surface);
  return surface;
}

beforeEach(() => {
  vi.useFakeTimers();
  promptUnanswered.mockClear();
});
afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it.each([
  { params: { ...received, received: false }, surface: undefined, state: "not_received" },
  { params: { ...received, heldByAnimation: true }, surface: undefined, state: "held_by_animation" },
  { params: received, surface: undefined, state: "off_screen" },
  { params: received, surface: { className: "board-prompt", left: 5_000 }, state: "off_screen" },
  { params: received, surface: { className: "decision-board-return", left: 0 }, state: "board_view" },
])("reports a prompt open for 30 seconds as $state", ({ params, surface, state }) => {
  if (surface) {
    showSurface(surface.className, surface.left);
  }
  renderHook(() => useUnansweredPromptReport({ ...params, matchId: "match" }));
  vi.advanceTimersByTime(29_999);
  expect(promptUnanswered).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(promptUnanswered).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ kind: "selectCards", state, matchId: "match" }),
  );
});

it("tells a reachable prompt from one behind another layer", () => {
  const surface = showSurface("board-prompt");
  const hitTest = vi.fn<Document["elementFromPoint"]>(() => surface);
  document.elementFromPoint = hitTest;
  const { rerender } = renderHook((current) => useUnansweredPromptReport(current), { initialProps: received });
  vi.advanceTimersByTime(30_000);
  hitTest.mockReturnValue(document.body);
  rerender({ ...received, prompt: { ...prompt, decisionId: "next" } });
  vi.advanceTimersByTime(30_000);
  expect(promptUnanswered.mock.calls.map(([report]) => report)).toMatchObject([
    { state: "visible" },
    { state: "covered" },
  ]);
});

it("stays silent when the prompt is answered or the page is in the background", () => {
  const { rerender } = renderHook(
    (current: typeof prompt | undefined) => useUnansweredPromptReport({ ...received, prompt: current }),
    { initialProps: prompt as typeof prompt | undefined },
  );
  vi.advanceTimersByTime(20_000);
  rerender(undefined);
  vi.advanceTimersByTime(30_000);
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  rerender({ ...prompt, decisionId: "next" });
  vi.advanceTimersByTime(30_000);
  expect(promptUnanswered).not.toHaveBeenCalled();
});
