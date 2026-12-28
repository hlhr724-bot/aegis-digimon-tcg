// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import { BOOSTER_BINDERS_KEY } from "@/packOpening/binders/BoosterBinder";
import { BoosterBinders } from "@/packOpening/binders/BoosterBinders";
import { readBoosterBinders } from "@/packOpening/binders/readBoosterBinders";
import type { BoosterBox } from "@/packOpening/BoosterProgress";

const box: BoosterBox = {
  setId: "BT1",
  packs: [
    { openedAt: 1, cards: [{ cardId: "BT1-010" }, { cardId: "BT1-011" }] },
    { openedAt: 2, cards: [{ cardId: "BT1-010" }, { cardId: "BT1-010", artId: "BT1-010_P1" }] },
  ],
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

function renderBinders(activeBox: BoosterBox | null = box) {
  return render(
    <I18nProvider>
      <BoosterBinders box={activeBox} />
    </I18nProvider>,
  );
}

function saveBinder(name: string) {
  fireEvent.change(screen.getByRole("textbox", { name: "Binder name" }), { target: { value: name } });
  fireEvent.click(screen.getByRole("button", { name: "Save opened cards (4)" }));
}

describe("BoosterBinders", () => {
  it("saves the opened cards under a name and keeps them after a reload", () => {
    const view = renderBinders();
    saveBinder("  First box  ");
    view.unmount();
    renderBinders(null);
    fireEvent.click(screen.getByRole("button", { name: /First box/, expanded: false }));
    const cards = [...document.querySelectorAll(".booster-binders__cards > li")];
    expect(cards.map((card) => card.querySelector<HTMLElement>("[data-art-id]")!.dataset.artId)).toEqual([
      "BT1-010",
      "BT1-010_P1",
      "BT1-011",
    ]);
    expect(cards.map((card) => card.querySelector(".booster-binders__count")!.textContent)).toEqual(["×2", "×1", "×1"]);
  });

  it("deletes only the confirmed binder", () => {
    renderBinders();
    saveBinder("Keep");
    saveBinder("Drop");
    fireEvent.click(screen.getByRole("button", { name: "Delete binder: Drop" }));
    expect(readBoosterBinders()).toHaveLength(2);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete binder" }));
    expect(readBoosterBinders().map((binder) => binder.name)).toEqual(["Keep"]);
    expect(screen.queryByText("Drop")).toBeNull();
  });

  it("requires a name and at least one opened card", () => {
    const view = renderBinders();
    expect(screen.getByRole("button", { name: "Save opened cards (4)" })).toHaveProperty("disabled", true);
    view.unmount();
    renderBinders(null);
    fireEvent.change(screen.getByRole("textbox", { name: "Binder name" }), { target: { value: "Empty" } });
    expect(screen.getByRole("button", { name: "Save opened cards (0)" })).toHaveProperty("disabled", true);
  });

  it("reports a failed save and keeps the typed name", () => {
    renderBinders();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    saveBinder("Too big");
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Binder name" })).toHaveProperty("value", "Too big");
    expect(screen.getByText("No binders yet.")).toBeTruthy();
  });

  it("ignores damaged stored binders", () => {
    localStorage.setItem(
      BOOSTER_BINDERS_KEY,
      JSON.stringify([
        { id: "broken" },
        { id: "bad-art", name: "Bad art", setId: "BT1", cards: [{ cardId: "BT1-010", artId: 7 }] },
        {
          id: "good",
          name: "Good",
          setId: "BT1",
          cards: [{ cardId: "BT1-010" }, { cardId: "BT1-011", artId: "BT1-011_P1" }],
        },
      ]),
    );
    expect(readBoosterBinders().map((binder) => binder.id)).toEqual(["good"]);
  });
});
