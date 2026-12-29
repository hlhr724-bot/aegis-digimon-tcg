// @vitest-environment jsdom
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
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

function buildRoomDeck(cardId: string) {
  return ["BT1-010", "BT1-011", "BT1-012", "BT1-013", "BT1-014", "BT1-015", "BT1-016", "BT1-017", "BT1-018"]
    .concat(["BT1-019", "BT1-020", "BT1-021"])
    .flatMap((officialId) => Array<string>(4).fill(officialId))
    .concat(Array<string>(2).fill(cardId));
}

function openRoom({ build, canUse = true, target }: RoomParams) {
  const base = createCustomBuildPayload({ build, cards: [{ cardNumber: 6 }, { cardNumber: 7, isScripted: false }] });
  const mainDeck = buildRoomDeck(base.cards[0]!.definition.cardId);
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
        code="ABC234"
        mode={CustomPlayMode.PRIVATE_AUTOMATIC.value}
        onJoin={() => undefined}
        onLeave={() => undefined}
      />
    </I18nProvider>,
  );
  const link = await screen.findByRole("link", { name: "Build deck" });
  expect(link.getAttribute("href")).toBe("/decks/custom/new/" + setId + "/73/rooms/ABC234/private_automatic");
  fireEvent.click(link);
  const route = navigate.mock.calls[0]![0].customCards;
  assert(route?.kind === "newDeck");
  expect(route.room).toEqual({ code: "ABC234", mode: CustomPlayMode.PRIVATE_AUTOMATIC.value });
  const source = await loadCustomDeckSource(route);
  expect(source.publishedBuild).toEqual({ setId, build });
});

it("sends the selected showcase even with a disabled personal deck with the same id", async () => {
  const base = createCustomBuildPayload({ build: 86 });
  const { setId, build } = base;
  const mainDeck = buildRoomDeck(base.cards[0]!.definition.cardId);
  const showcase = { deckId: "starter", name: "Showcase", mainDeck, eggDeck: [] };
  const payload = { ...base, showcaseDecks: [showcase] };
  stubCustomCardsFetch({
    "/custom-decks": { decks: [{ ...showcase, setId, name: "Personal", mainDeck: [] }] },
    "/builds/86": payload,
  });
  await customBuildStore.load({ setId, build });
  const onJoin = vi.fn<(deck: unknown) => void>();
  render(
    <I18nProvider>
      <RoomDeckChoice
        signedIn
        code="ABC234"
        mode={CustomPlayMode.PRIVATE_AUTOMATIC.value}
        payload={payload}
        navigate={() => undefined}
        onJoin={onJoin}
        onLeave={() => undefined}
      />
    </I18nProvider>,
  );
  expect(await screen.findByRole("radio", { name: /Personal/ })).toHaveProperty("disabled", true);
  fireEvent.click(screen.getByRole("radio", { name: /Showcase/ }));
  expect(screen.getByRole("radio", { name: /Personal/ })).toHaveProperty("checked", false);
  fireEvent.click(screen.getByRole("button", { name: "Join room" }));
  expect(onJoin).toHaveBeenCalledExactlyOnceWith({ name: "Showcase", mainDeck, eggDeck: [] });
});

it("checks the room again and preselects the saved personal deck without autojoining", async () => {
  const payload = createCustomBuildPayload({ build: 87, cards: [{ cardNumber: 2 }] });
  const { setId, build } = payload;
  const deckId = "personal";
  const target = {
    kind: "play",
    setId,
    build,
    deckId,
    roomCode: "ABC234",
    mode: CustomPlayMode.PRIVATE_AUTOMATIC.value,
  } as const;
  vi.mocked(lookupPrivateRoom).mockResolvedValue({ ...rules, customBuild: setId + ":87" });
  stubCustomCardsFetch({
    "/custom-sets/configuration": { audience: "everyone", canUse: true, limits: {} },
    "/custom-decks": { decks: [{ deckId, setId, name: "Personal", mainDeck: buildRoomDeck("#002"), eggDeck: [] }] },
    "/builds/87": payload,
  });
  const start = vi.fn<(request: unknown) => void>();
  render(
    <I18nProvider>
      <JoinCustomRoom signedIn code="ABC234" target={target} navigate={() => undefined} onStartMatch={start} />
    </I18nProvider>,
  );
  expect(await screen.findByRole("radio", { name: /Personal/ })).toHaveProperty("checked", true);
  expect(lookupPrivateRoom).toHaveBeenCalledExactlyOnceWith("ABC234");
  expect(start).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Join room" }));
  expect(start).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ room: { code: "ABC234", host: false } }));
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
