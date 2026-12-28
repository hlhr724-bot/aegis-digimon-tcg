// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ArenaInputCommand } from "@/game/input/ArenaInputCommand";
import { ArenaInputPrompts } from "@/game/input/ArenaInputPrompts";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const isTurned = this.dataset.state === "suspended";
    return new DOMRect(isTurned ? 80 : 100, 200, isTurned ? 140 : 100, isTurned ? 100 : 140);
  });
});
afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function renderFocused({ region, state }: { region: string; state: string }) {
  document.body.insertAdjacentHTML(
    "beforeend",
    `<div data-arena-region="${region}"><button><span data-state="${state}"></span></button></div>`,
  );
  const element = document.querySelector<HTMLElement>("[data-arena-region] button")!;
  const getPrompts = () => [{ element, command: ArenaInputCommand.CONFIRM.value }];
  render(<ArenaInputPrompts getPrompts={getPrompts} glyphs={{}} face={false} layout={undefined} />);
  act(() => vi.advanceTimersToNextFrame());
  return document.querySelector<HTMLElement>(".arena-input-ring");
}

it.each([
  { state: "active", width: "100px", height: "140px" },
  { state: "suspended", width: "140px", height: "100px" },
])("draws the focus ring around the $state card", ({ state, width, height }) => {
  const ring = renderFocused({ region: "opponentField", state })!;
  expect({ width: ring.style.width, height: ring.style.height }).toEqual({ width, height });
});

it("leaves hand cards with their own focus outline", () => {
  expect(renderFocused({ region: "hand", state: "active" })).toBeNull();
});
