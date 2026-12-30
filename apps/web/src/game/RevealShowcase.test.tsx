// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hoverZoomPreference } from "@/design/hoverZoomPreference";
import { readStylesheet } from "@/game/style/stylesheetSource";
import { I18nProvider } from "../i18n";
import { CardOpenerProvider } from "./cardLinks";
import { RevealShowcase } from "./RevealShowcase";
import type { RevealShowcase as RevealShowcaseModel } from "./match/present/revealShowcases";
import type { RevealPreview } from "@/game/useLingeringRevealPreview";

const showcase: RevealShowcaseModel = {
  key: 1,
  seat: 1,
  sourceCardId: "BT1-010",
  cards: [{ cardId: "BT1-009", artId: "BT1-009-P1" }, { cardId: "BT1-011" }],
  eventIndices: [0, 1],
};

function renderRow({
  onOpenCard = vi.fn<(cardId: string, artId?: string) => void>(),
  onHoldChange = vi.fn<(held: boolean) => void>(),
  onPreviewChange = vi.fn<(preview: RevealPreview | null) => void>(),
  cardDetailOpen = false,
} = {}) {
  const view = (detailOpen: boolean) => (
    <I18nProvider>
      <CardOpenerProvider onOpenCard={onOpenCard}>
        <RevealShowcase
          showcase={showcase}
          cardDetailOpen={detailOpen}
          onHoldChange={onHoldChange}
          onPreviewChange={onPreviewChange}
        />
      </CardOpenerProvider>
    </I18nProvider>
  );
  const rendered = render(view(cardDetailOpen));
  return {
    onOpenCard,
    onHoldChange,
    onPreviewChange,
    rerender: (detailOpen: boolean) => rendered.rerender(view(detailOpen)),
  };
}

function revealedCards() {
  return screen.getAllByRole("button");
}

beforeEach(() => {
  hoverZoomPreference.setEnabled(true);
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    matches: query === "(hover: hover) and (pointer: fine)",
    media: query,
    onchange: null,
    addEventListener: vi.fn<MediaQueryList["addEventListener"]>(),
    removeEventListener: vi.fn<MediaQueryList["removeEventListener"]>(),
    addListener: vi.fn<MediaQueryList["addListener"]>(),
    removeListener: vi.fn<MediaQueryList["removeListener"]>(),
    dispatchEvent: vi.fn<MediaQueryList["dispatchEvent"]>(),
  }));
});

afterEach(() => {
  cleanup();
  hoverZoomPreference.setEnabled(false);
  vi.restoreAllMocks();
});

describe("RevealShowcase", () => {
  it("opens the clicked card's details with its art", () => {
    const { onOpenCard } = renderRow();
    fireEvent.click(revealedCards()[0]!);
    expect(onOpenCard).toHaveBeenCalledWith("BT1-009", "BT1-009-P1");
  });

  it("lets keyboard users reach every revealed card", () => {
    renderRow();
    const cards = revealedCards();
    expect(cards).toHaveLength(2);
    for (const card of cards) expect(card.tagName).toBe("BUTTON");
  });

  it("shows the enlarged preview while the pointer is over a card", () => {
    renderRow();
    fireEvent.pointerEnter(revealedCards()[1]!, { pointerType: "mouse" });
    act(() => {
      window.dispatchEvent(Object.assign(new Event("pointermove"), { pointerType: "mouse", clientX: 40, clientY: 60 }));
    });
    expect(screen.getByTestId("card-zoom-preview")).toBeTruthy();
    fireEvent.pointerLeave(revealedCards()[1]!, { pointerType: "mouse" });
    expect(screen.queryByTestId("card-zoom-preview")).toBeNull();
  });

  it("reports the hovered card's preview so it can outlive the row", () => {
    const { onPreviewChange } = renderRow();
    fireEvent.pointerEnter(revealedCards()[0]!, { pointerType: "mouse" });
    act(() => {
      window.dispatchEvent(Object.assign(new Event("pointermove"), { pointerType: "mouse", clientX: 40, clientY: 60 }));
    });
    expect(onPreviewChange).toHaveBeenLastCalledWith({ cardId: "BT1-009", artId: "BT1-009-P1", x: 40, y: 60 });
    fireEvent.pointerLeave(revealedCards()[0]!, { pointerType: "mouse" });
    expect(onPreviewChange).toHaveBeenLastCalledWith(null);
  });

  it("keeps the match moving while the pointer rests on a card", () => {
    const { onHoldChange } = renderRow();
    fireEvent.pointerEnter(revealedCards()[0]!, { pointerType: "mouse" });
    fireEvent.pointerMove(revealedCards()[0]!, { pointerType: "mouse" });
    expect(onHoldChange).not.toHaveBeenCalledWith(true);
    expect(screen.getByTestId("reveal-showcase").dataset.held).toBeUndefined();
  });

  it("holds the row while a card detail opened from it stays open", () => {
    const { onHoldChange, rerender } = renderRow();
    fireEvent.pointerEnter(revealedCards()[0]!, { pointerType: "mouse" });
    fireEvent.click(revealedCards()[0]!);
    rerender(true);
    fireEvent.pointerLeave(revealedCards()[0]!, { pointerType: "mouse" });
    expect(onHoldChange).toHaveBeenLastCalledWith(true);
    rerender(false);
    expect(onHoldChange).toHaveBeenLastCalledWith(false);
  });

  it("takes pointer input only on its cards so the rest of the layer stays click-through", () => {
    const css = readStylesheet("game.css");
    expect(css).toMatch(/\.battle-showcase \{[^}]*pointer-events: none;/);
    expect(css).toMatch(/\.battle-showcase__card \{[^}]*pointer-events: auto;/);
  });
});

it("labels a revealed card placed under a Tamer separately from cards added to hand", () => {
  render(
    <I18nProvider>
      <RevealShowcase
        showcase={{
          ...showcase,
          outcome: true,
          cards: [
            { cardId: "ST23-09", taken: true },
            { cardId: "BT25-046", taken: true, underTamer: true },
            { cardId: "ST23-06", taken: false },
          ],
        }}
      />
    </I18nProvider>,
  );
  expect(screen.getByRole("button", { name: /Atra.*: Added to hand/ })).toBeTruthy();
  expect(screen.getByText("Under Tamer")).toBeTruthy();
  expect(screen.getByRole("button", { name: /Gekkomon: Under Tamer/ }).closest("li")?.dataset.taken).toBe("true");
  expect(screen.getByRole("button", { name: /Gekkomon: Not taken/ })).toBeTruthy();
});

it.each([
  { outcome: undefined, caption: "Taichi revealed with Gigimon" },
  { outcome: true as const, caption: "Taichi added to hand with Gigimon" },
])("names the revealing player for a spectator: $caption", ({ outcome, caption }) => {
  render(
    <I18nProvider>
      <RevealShowcase showcase={{ ...showcase, sourceCardId: "BT2-001", outcome }} playerName="Taichi" />
    </I18nProvider>,
  );
  expect(screen.getByText(caption)).toBeTruthy();
});
