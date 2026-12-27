// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n";
import { CardOpenerProvider } from "./cardLinks";
import { SidePanelStack } from "./SidePanelStack";
import { SIDE_PANEL_LIFETIME_MS, type SidePanel } from "./sidePanels";
import { Side } from "./side";

afterEach(cleanup);

function panel(overrides: Partial<SidePanel> = {}): SidePanel {
  return {
    id: "p1",
    titleKey: "panel.discardedCards",
    side: Side.Viewer,
    cards: [
      { cardId: "BT1-001", badge: 1 },
      { cardId: "BT1-002", badge: 2 },
    ],
    ordered: false,
    createdAt: 0,
    ...overrides,
  };
}

function renderPanel(shown: SidePanel = panel(), onDismiss: (id: string) => void = () => undefined, held = false) {
  return render(
    <I18nProvider>
      <SidePanelStack panel={shown} remainingMs={SIDE_PANEL_LIFETIME_MS} held={held} onDismiss={onDismiss} />
    </I18nProvider>,
  );
}

describe("SidePanelStack", () => {
  it("marks whose cards moved, so the slot it sits in can be read at a glance", () => {
    renderPanel(panel({ side: Side.Opponent }));
    expect(screen.getByTestId("side-panel").getAttribute("data-side")).toBe("opp");
  });

  it("pauses the eroding border while a decision holds the clock", () => {
    renderPanel(panel(), () => undefined, true);
    expect(screen.getByTestId("side-panel-stack").getAttribute("data-held")).toBe("true");
  });

  it("advances to the next moment through its close button", () => {
    const onDismiss = vi.fn<(id: string) => void>();
    renderPanel(panel(), onDismiss);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss Discarded cards from hand" }));
    expect(onDismiss).toHaveBeenCalledWith("p1");
  });
});

describe("card move strip", () => {
  it("names a single moved card and drains over the reading time", () => {
    const { container } = render(
      <I18nProvider>
        <SidePanelStack
          panel={panel({ titleKey: "panel.deckBottomCard", cards: [{ cardId: "BT1-001", badge: 1 }] })}
          remainingMs={1234}
          onDismiss={() => undefined}
        />
      </I18nProvider>,
    );
    const strip = screen.getByTestId("side-panel");
    expect(strip.classList.contains("card-move-strip")).toBe(true);
    expect(screen.getByText("Yokomon (BT1-001)")).toBeTruthy();
    expect(screen.queryByText("1 cards")).toBeNull();
    expect(container.querySelector<HTMLElement>(".card-move-strip__life")!.style.animationDuration).toBe("1234ms");
  });

  it("counts several moved cards and shows art for each one", () => {
    const { container } = renderPanel();
    expect(screen.getByText("2 cards")).toBeTruthy();
    expect(container.querySelectorAll(".card-move-strip__art")).toHaveLength(2);
  });

  it.each([
    ["notice.deletion", "deletion"],
    ["panel.deletedCards", "deletion"],
    ["panel.discardedCards", "trash"],
    ["panel.cardsAddedToHand", "gain"],
    ["panel.deckBottomCard", null],
  ] as const)("colors %s by what happened to the cards", (titleKey, tone) => {
    renderPanel(panel({ titleKey }));
    expect(screen.getByTestId("side-panel").getAttribute("data-tone")).toBe(tone);
  });

  it("shows a played card as a strip", () => {
    renderPanel(panel({ titleKey: "panel.playedCard", cards: [{ cardId: "BT1-001", badge: 1 }] }));
    expect(screen.getByTestId("side-panel").classList.contains("card-move-strip")).toBe(true);
    expect(screen.getByText("Yokomon (BT1-001)")).toBeTruthy();
  });
});

describe("side panel card links", () => {
  function renderWithOpener(shown: SidePanel, onOpenCard: (cardId: string) => void) {
    return render(
      <I18nProvider>
        <CardOpenerProvider onOpenCard={onOpenCard}>
          <SidePanelStack panel={shown} remainingMs={SIDE_PANEL_LIFETIME_MS} onDismiss={() => undefined} />
        </CardOpenerProvider>
      </I18nProvider>,
    );
  }

  it("names every card the panel lists, so a deleted card can be read", () => {
    renderPanel(panel({ titleKey: "panel.deletedCards" }));
    const shown = screen.getByTestId("side-panel");
    expect(shown.textContent).toContain("Yokomon");
    expect(shown.textContent).toContain("Bebydomon");
  });

  it("opens a listed card from its name", () => {
    const opened: string[] = [];
    renderWithOpener(panel({ titleKey: "panel.deletedCards" }), (cardId) => opened.push(cardId));
    fireEvent.click(screen.getByRole("button", { name: "Open Bebydomon (BT1-002)" }));
    expect(opened).toEqual(["BT1-002"]);
  });

  it("leaves the names as plain text when there is nowhere to open a card", () => {
    renderPanel();
    expect(screen.queryByRole("button", { name: /^Open / })).toBeNull();
  });
});
