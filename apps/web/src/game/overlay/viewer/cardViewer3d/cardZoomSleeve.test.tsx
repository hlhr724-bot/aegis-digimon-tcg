// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CardInstance } from "@aegis/shared/schema/CardInstance";
import { Permanent } from "@aegis/shared/schema/Permanent";
import { PlayerState } from "@aegis/shared/schema/PlayerState";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setCardSleeveId } from "@/design/sleeve";
import { CardZoomOverlay } from "@/game/overlay/viewer/CardZoomOverlay";
import { FieldCardMenu } from "@/game/screen/layout/FieldCardMenu";
import { PermanentStackView } from "@/game/screen/layout/PermanentStackView";
import { PileViewers } from "@/game/screen/layout/PileViewers";
import { Side } from "@/game/side";
import { I18nProvider } from "@/i18n/I18nProvider";

vi.mock("@/game/arena3d/isWebGlAvailable", () => ({ isWebGlAvailable: () => true }));
vi.mock("@/game/overlay/viewer/cardViewer3d/CardViewer3d", () => ({
  CardViewer3d: ({ backUrl }: { backUrl: string }) => <div data-testid="card-viewer-back">{backUrl}</div>,
}));

const SELECTED_SLEEVE = "/sleeves/omnimon.webp";
const DEFAULT_SLEEVE = "/sleeves/digimon-standard.webp";
const CARD_ID = "ST1-03";

beforeEach(() => {
  localStorage.clear();
  setCardSleeveId("omnimon");
});
afterEach(cleanup);

function noop() {}

function buildCard(ownerSeat: number): CardInstance {
  return Object.assign(new CardInstance(), { instanceId: "agumon", cardId: CARD_ID, faceUp: true, ownerSeat });
}

function buildPermanent(side: Side): Permanent {
  const seat = side === Side.Viewer ? 0 : 1;
  return Object.assign(new Permanent(), {
    permanentId: "agumon-permanent",
    controllerSeat: seat,
    topCard: buildCard(seat),
  });
}

function buildPlayer(seat: number): PlayerState {
  const player = new PlayerState();
  player.trash.push(buildCard(seat));
  return player;
}

function renderFieldCardMenu(side: Side): ReactNode {
  const permanent = buildPermanent(side);
  return (
    <FieldCardMenu
      permanent={permanent}
      presentedPermanent={permanent}
      side={side}
      x={0}
      y={0}
      container={null}
      returnFocusTo={null}
      viewerSeat={0}
      fate={undefined}
      sheet={false}
      stackCards={[]}
      mine={side === Side.Viewer}
      activatable={false}
      promotable={false}
      linkTargets={[]}
      onPromote={noop}
      onActivateEffect={noop}
      onLink={noop}
      onViewStack={noop}
      onAttack={noop}
      onVortex={noop}
      onClose={noop}
    />
  );
}

function renderStackView(side: Side): ReactNode {
  const permanent = buildPermanent(side);
  return (
    <PermanentStackView
      permanent={permanent}
      presentedPermanent={permanent}
      mine={side === Side.Viewer}
      side={side}
      container={null}
      returnFocusTo={null}
      viewerSeat={0}
      cards={[]}
      fate={undefined}
      onAttack={noop}
      onVortex={noop}
      onClose={noop}
    />
  );
}

function renderTrash(side: Side): ReactNode {
  return (
    <PileViewers
      matchId="zoom-sleeve"
      trashView={side}
      securityView={null}
      viewer={buildPlayer(0)}
      opponent={buildPlayer(1)}
      opponentName="Rival"
      revealedZoneView={null}
      sheet
      trashActivatable={false}
      onActivateTrashEffect={noop}
      onCloseTrash={noop}
      onCloseSecurity={noop}
      onCloseRevealedZone={noop}
    />
  );
}

function openFromInspector() {
  fireEvent.click(screen.getByRole("button", { name: "Enlarge card" }));
}

function openFromPile() {
  fireEvent.click(screen.getByAltText("Agumon").closest("button")!);
}

it.each([
  { surface: "field card menu", renderSurface: renderFieldCardMenu, openZoom: openFromInspector },
  { surface: "stack view", renderSurface: renderStackView, openZoom: openFromInspector },
  { surface: "trash", renderSurface: renderTrash, openZoom: openFromPile },
])("turns a $surface card over to its owner's sleeve", async ({ renderSurface, openZoom }) => {
  const { unmount } = render(<I18nProvider>{renderSurface(Side.Opponent)}</I18nProvider>);
  openZoom();
  expect((await screen.findByTestId("card-viewer-back")).textContent).toBe(DEFAULT_SLEEVE);
  unmount();

  render(<I18nProvider>{renderSurface(Side.Viewer)}</I18nProvider>);
  openZoom();
  expect((await screen.findByTestId("card-viewer-back")).textContent).toBe(SELECTED_SLEEVE);
});

it("keeps the local sleeve off a card whose owner is unknown", async () => {
  render(
    <I18nProvider>
      <CardZoomOverlay cardId={CARD_ID} onClose={noop} />
    </I18nProvider>,
  );
  expect((await screen.findByTestId("card-viewer-back")).textContent).toBe(DEFAULT_SLEEVE);
});
