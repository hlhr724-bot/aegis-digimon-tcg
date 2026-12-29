// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, assert, beforeEach, expect, it, vi } from "vitest";
import { customCardsConfigurationStore } from "@/customCards/configuration/customCardsConfigurationStore";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import { loadCustomDeckSource } from "@/customCards/deck/loadCustomDeckSource";
import { RoomDeckChoice } from "@/customCards/play/RoomDeckChoice";
import { JoinCustomRoom } from "@/customCards/play/JoinCustomRoom";
import { createCustomBuildPayload } from "@/customCards/testkit/createCustomBuildPayload";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import type { AppRoute } from "@/routes";
import { I18nProvider } from "@/i18n/I18nProvider";
import { lookupPrivateRoom } from "@/net/client";

vi.mock("@/net/client", () => ({ lookupPrivateRoom: vi.fn<typeof lookupPrivateRoom>() }));

const rules = { roomId: "room", unlimited: true, format: "unlimited", turnOrder: "random" } as const;

beforeEach(() => {
  localStorage.setItem("aegis.locale", "en");
  customCardsConfigurationStore.reset();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.mocked(lookupPrivateRoom).mockReset();
});

type RoomParams = { build: number; canUse?: boolean; target?: Partial<CustomPlayTarget> };

function openRoom({ build, canUse = true, target }: RoomParams) {
  const base = createCustomBuildPayload({ build, cards: [{ cardNumber: 6 }, { cardNumber: 7, isScripted: false }] });
  const mainDeck = ["BT1-010", "BT1-011", "BT1-012", "BT1-013", "BT1-014", "BT1-015", "BT1-016", "BT1-017", "BT1-018"]
    .concat(["BT1-019", "BT1-020", "BT1-021"])
    .flatMap((cardId) => Array<string>(4).fill(cardId))
    .concat(Array<string>(2).fill(base.cards[0]!.definition.cardId));
  const showcase = { deckId: "tide", name: "High Tide", mainDeck, eggDeck: [] };
  const fetchStub = stubCustomCardsFetch({
    "/custom-sets/configuration": { audience: "everyone", canUse, limits: {} },
    [`/builds/${build}`]: { ...base, showcaseDecks: [showcase] },
  });
  const onStartMatch = vi.fn<(...values: unknown[]) => void>();
  const navigate = vi.fn<(...values: unknown[]) => void>();
  render(
    <I18nProvider>
      <JoinCustomRoom
        code="ABC234"
        signedIn={false}
        navigate={navigate}
        target={{ kind: "play", roomCode: "ABC234", ...target }}
        onStartMatch={onStartMatch}
      />
    </I18nProvider>,
  );
  return { fetchStub, onStartMatch, navigate, mainDeck };
}

it("opens the deck editor with the room version even when a newer one exists", async () => {
  const payload = createCustomBuildPayload({ build: 73 });
  const { setId, build } = payload;
  stubCustomCardsFetch({
    "/custom-decks": { decks: [] },
    "/builds/73": payload,
    ["/custom-sets/" + setId]: { setId, latestBuild: { build: 74 }, libraryBuild: null },
  });
  await customBuildStore.load({ setId, build });
  const navigate = vi.fn<(route: AppRoute) => void>();
  render(
    <I18nProvider>
      <RoomDeckChoice
        signedIn
        navigate={navigate}
        payload={payload}
        mode="private_automatic"
        onJoin={() => undefined}
        onLeave={() => undefined}
      />
    </I18nProvider>,
  );
  const link = await screen.findByRole("link", { name: "Build deck" });
  expect(link.getAttribute("href")).toBe("/decks/custom/new/" + setId + "/73");
  fireEvent.click(link);
  const route = navigate.mock.calls[0]![0].customCards;
  assert(route?.kind === "newDeck");
  const source = await loadCustomDeckSource(route);
  expect(source.publishedBuild).toEqual({ setId, build });
});

it("shows the set and joins only after the guest accepts and picks a deck", async () => {
  vi.mocked(lookupPrivateRoom).mockResolvedValue({ ...rules, customBuild: "K7M4Q2XP:51" });
  const { onStartMatch, mainDeck } = openRoom({ build: 51 });
  const accept = await screen.findByRole("button", { name: "Accept and join" });
  expect(screen.getByText("Tidebreak Rebellion")).toBeTruthy();
  expect(screen.getByText(/1 Scripted cards, 1 Manual cards/)).toBeTruthy();
  expect(screen.queryByRole("radio")).toBeNull();
  expect(onStartMatch).not.toHaveBeenCalled();
  fireEvent.click(accept);
  const join = await screen.findByRole("button", { name: "Join room" });
  expect(join).toHaveProperty("disabled", true);
  expect(onStartMatch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("radio"));
  fireEvent.click(join);
  expect(onStartMatch).toHaveBeenCalledExactlyOnceWith({
    customBuild: { setId: "K7M4Q2XP", build: 51 },
    mode: "private_automatic",
    deck: { name: "High Tide", mainDeck, eggDeck: [] },
    room: { code: "ABC234", host: false },
  });
});

it("asks for a new code when the room is closed", async () => {
  vi.mocked(lookupPrivateRoom).mockRejectedValue(new Error("room not found"));
  openRoom({ build: 52 });
  expect(await screen.findByText("This room is closed")).toBeTruthy();
  expect(screen.getByText("Ask for a new code.")).toBeTruthy();
});

it("does not load the set for a player who cannot use custom cards", async () => {
  vi.mocked(lookupPrivateRoom).mockResolvedValue({ ...rules, customBuild: "K7M4Q2XP:53" });
  const { fetchStub } = openRoom({ build: 53, canUse: false });
  expect(await screen.findByText("Custom cards are not available")).toBeTruthy();
  expect(fetchStub.mock.calls.some(([url]) => String(url).includes("/builds/"))).toBe(false);
});

it("lets a guest return to the same room after a rematch and wait for the host", async () => {
  const { onStartMatch } = openRoom({
    build: 54,
    target: { setId: "K7M4Q2XP", build: 54, mode: "private_manual", hostsRoom: false },
  });
  fireEvent.click(await screen.findByRole("radio"));
  fireEvent.click(screen.getByRole("button", { name: "Join room" }));
  expect(lookupPrivateRoom).not.toHaveBeenCalled();
  expect(onStartMatch).toHaveBeenCalledWith(
    expect.objectContaining({ mode: "private_manual", room: { code: "ABC234", host: false, waitForHost: true } }),
  );
});
