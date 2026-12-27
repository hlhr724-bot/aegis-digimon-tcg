// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { CardInstance } from "@aegis/shared/schema/CardInstance";
import { PlayerState } from "@aegis/shared/schema/PlayerState";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import { PileViewers } from "@/game/screen/layout/PileViewers";
import { trashSetAsideStore } from "@/game/trashSetAside/trashSetAsideStore";
import { Side } from "@/game/side";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

function buildPlayer(): PlayerState {
  const player = new PlayerState();
  for (const [instanceId, cardId] of [
    ["agumon", "ST1-03"],
    ["gabumon", "BT1-009"],
  ]) {
    const card = new CardInstance();
    card.instanceId = instanceId!;
    card.cardId = cardId!;
    player.trash.push(card);
  }
  return player;
}

function openTrash({ matchId, sheet }: { matchId: string; sheet: boolean }) {
  return render(
    <I18nProvider>
      <PileViewers
        matchId={matchId}
        trashView={Side.Viewer}
        securityView={null}
        viewer={buildPlayer()}
        opponent={new PlayerState()}
        opponentName="Rival"
        revealedZoneView={null}
        sheet={sheet}
        trashActivatable={false}
        onActivateTrashEffect={() => {}}
        onCloseTrash={() => {}}
        onCloseSecurity={() => {}}
        onCloseRevealedZone={() => {}}
      />
    </I18nProvider>,
  );
}

function getMarkButtons() {
  return within(screen.getByRole("dialog")).queryAllByRole("button", { name: /^Set aside/ });
}

it.each([
  { layout: "phone", sheet: true },
  { layout: "desktop", sheet: false },
])("filters the $layout trash to the cards set aside", ({ layout, sheet }) => {
  openTrash({ matchId: `filter-${layout}`, sheet });
  fireEvent.click(getMarkButtons()[0]!);
  expect(getMarkButtons().map((button) => button.getAttribute("aria-pressed"))).toEqual(["true", "false"]);

  fireEvent.click(screen.getByRole("switch", { name: "Only cards set aside" }));
  expect(getMarkButtons()).toHaveLength(1);

  fireEvent.click(getMarkButtons()[0]!);
  expect(getMarkButtons()).toHaveLength(0);
  expect(screen.getByText("no cards set aside")).toBeTruthy();
});

it("keeps the marks when the viewer reopens and drops them in another match", () => {
  const firstView = openTrash({ matchId: "first-match", sheet: false });
  fireEvent.click(getMarkButtons()[0]!);
  firstView.unmount();

  const reopened = openTrash({ matchId: "first-match", sheet: false });
  expect(getMarkButtons()[0]!.getAttribute("aria-pressed")).toBe("true");
  reopened.unmount();

  openTrash({ matchId: "second-match", sheet: false });
  expect(getMarkButtons().every((button) => button.getAttribute("aria-pressed") === "false")).toBe(true);
});

it("restores the marks after the page reloads", async () => {
  trashSetAsideStore.toggle({ matchId: "reloaded-match", instanceId: "agumon" });
  vi.resetModules();
  const reloaded = await import("@/game/trashSetAside/trashSetAsideStore");
  expect(reloaded.trashSetAsideStore.getInstanceIds("reloaded-match")).toEqual(["agumon"]);
});
