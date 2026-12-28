// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTitleAlert } from "@/game/useTitleAlert";

type Signals = { isMyTurn: boolean; promptKey?: string; enabled?: boolean };

const idle: Signals = { isMyTurn: false };

function renderAlert(initialProps: Signals = idle) {
  return renderHook(
    ({ isMyTurn, promptKey, enabled = true }: Signals) =>
      useTitleAlert({ isMyTurn, promptKey, enabled, text: "Your move!" }),
    { initialProps },
  );
}

function collectTitles(): string[] {
  return Array.from({ length: 3 }, () => {
    vi.advanceTimersByTime(1000);
    return document.title;
  });
}

function setPageFocus(focused: boolean) {
  vi.spyOn(document, "hasFocus").mockReturnValue(focused);
}

beforeEach(() => {
  vi.useFakeTimers();
  document.title = "Aegis";
  setPageFocus(false);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useTitleAlert", () => {
  it.each<{ signal: string; props: Signals }>([
    { signal: "the viewer's turn starts", props: { isMyTurn: true } },
    { signal: "the opponent's turn needs a decision", props: { isMyTurn: false, promptKey: "decision-1" } },
  ])("alternates the title when $signal and restores it when the need passes", ({ props }) => {
    const hook = renderAlert();
    hook.rerender(props);
    expect(collectTitles()).toEqual(["Your move!", "Aegis", "Your move!"]);

    hook.rerender(idle);
    expect(document.title).toBe("Aegis");
    expect(collectTitles()).toEqual(["Aegis", "Aegis", "Aegis"]);
  });

  it("restores the title when focus returns", () => {
    const hook = renderAlert();
    hook.rerender({ isMyTurn: true });
    vi.advanceTimersByTime(1000);

    setPageFocus(true);
    window.dispatchEvent(new Event("focus"));

    expect(collectTitles()).toEqual(["Aegis", "Aegis", "Aegis"]);
  });

  it("restores the title when the match screen closes", () => {
    const hook = renderAlert();
    hook.rerender({ isMyTurn: true });
    vi.advanceTimersByTime(1000);
    hook.unmount();

    expect(document.title).toBe("Aegis");
  });

  it("leaves the title alone while the page has focus or the setting is off", () => {
    const disabled = renderAlert();
    disabled.rerender({ isMyTurn: true, enabled: false });
    expect(collectTitles()).toEqual(["Aegis", "Aegis", "Aegis"]);

    setPageFocus(true);
    const focused = renderAlert();
    focused.rerender({ isMyTurn: true });
    expect(collectTitles()).toEqual(["Aegis", "Aegis", "Aegis"]);
  });

  it("ignores a step that resolves itself before the first change", () => {
    const hook = renderAlert();
    hook.rerender({ isMyTurn: false, promptKey: "decision-1" });
    vi.advanceTimersByTime(500);
    hook.rerender(idle);

    expect(collectTitles()).toEqual(["Aegis", "Aegis", "Aegis"]);
  });
});
