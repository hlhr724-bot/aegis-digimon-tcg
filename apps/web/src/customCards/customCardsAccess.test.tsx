// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AegisClient } from "@/App";
import { customCardsConfigurationStore } from "@/customCards/configuration/customCardsConfigurationStore";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { I18nProvider } from "@/i18n/I18nProvider";
import { PlayHeader } from "@/play/PlayHeader";
import { PlayTab } from "@/play/PlayTab";
import { Collection } from "@/screens/Collection";

vi.mock("@/design/PixelBackdrop", () => ({ PixelBackdrop: () => null }));
vi.mock("@/screens/CollectionCardLibrary", () => ({ CollectionCardLibrary: () => null }));
vi.mock("@/customCards/lab/SetPageScreen", () => ({
  SetPageScreen: ({ setId }: { setId: string }) => <p>set page {setId}</p>,
}));
vi.mock("@/customCards/play/CustomPlayScreen", () => ({
  CustomPlayScreen: ({ target }: { target: { roomCode?: string } }) => <p>room {target.roomCode ?? "none"}</p>,
}));

const LAZY_SCREEN = { timeout: 10_000 };

beforeEach(() => {
  localStorage.setItem("aegis.locale", "en");
  customCardsConfigurationStore.reset();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

function allowCustomCards(canUse: boolean) {
  return stubCustomCardsFetch({ "/community/custom-sets/configuration": { audience: "staff", canUse, limits: {} } });
}

function openApp(path: string) {
  window.history.replaceState(null, "", path);
  render(
    <I18nProvider>
      <AegisClient
        player={{ name: "Tamer", color: "Blue", shards: 0 }}
        setPlayer={() => undefined}
        decks={[]}
        activeDeckId=""
        setActiveDeckId={() => undefined}
        saveDeck={() => undefined}
        deleteDeck={() => undefined}
        dark={false}
        setDark={() => undefined}
      />
    </I18nProvider>,
  );
}

function renderPlayHeader() {
  render(
    <I18nProvider>
      <PlayHeader activeTab={PlayTab.MATCH.value} rankedEnabled onNav={() => undefined} />
    </I18nProvider>,
  );
}

const tabNames = () => screen.getAllByRole("tab").map((tab) => tab.textContent);

describe("access to custom cards", () => {
  it("shows the Custom play tab once the server allows it and asks the server once", async () => {
    const fetchStub = allowCustomCards(true);
    renderPlayHeader();
    renderPlayHeader();
    expect((await screen.findAllByRole("tab", { name: "Custom" })).length).toBe(2);
    cleanup();
    renderPlayHeader();
    expect(tabNames()).toEqual(["Match", "Ranked", "Custom", "Rooms"]);
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it("hides the Custom play tab when the server refuses or fails", async () => {
    allowCustomCards(false);
    renderPlayHeader();
    await waitFor(() => expect(customCardsConfigurationStore.get()?.canUse).toBe(false));
    expect(tabNames()).toEqual(["Match", "Ranked", "Rooms"]);
    customCardsConfigurationStore.reset();
    stubCustomCardsFetch({});
    await customCardsConfigurationStore.load();
    expect(customCardsConfigurationStore.get()?.canUse).toBe(false);
    allowCustomCards(true);
    await customCardsConfigurationStore.load();
    expect(customCardsConfigurationStore.get()?.canUse).toBe(true);
  });

  it("shows the Card Lab tab only when the collection receives the lab", async () => {
    render(
      <I18nProvider>
        <Collection />
      </I18nProvider>,
    );
    expect(tabNames()).not.toContain("Card Lab");
    cleanup();
    render(
      <I18nProvider>
        <Collection
          tab="lab"
          lab={{ view: "mine", signedIn: true, onSignIn: () => undefined, navigate: () => undefined }}
        />
      </I18nProvider>,
    );
    expect(tabNames()).toContain("Card Lab");
    expect(screen.getByRole("button", { name: "My sets" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("sends a visitor without access from the lab to the collection", async () => {
    allowCustomCards(false);
    openApp("/collection/lab/mine");
    await waitFor(() => expect(window.location.pathname).toBe("/collection"), LAZY_SCREEN);
  });

  it("keeps a shared set page and a room invite open without access", async () => {
    allowCustomCards(false);
    openApp("/collection/lab/sets/K7M4Q2XP");
    expect(await screen.findByText("set page K7M4Q2XP", undefined, LAZY_SCREEN)).toBeTruthy();
    await waitFor(() => expect(customCardsConfigurationStore.get()).toBeDefined());
    expect(window.location.pathname).toBe("/collection/lab/sets/K7M4Q2XP");
    cleanup();
    openApp("/play/custom/rooms/ABC234");
    expect(await screen.findByText("room ABC234", undefined, LAZY_SCREEN)).toBeTruthy();
    expect(window.location.pathname).toBe("/play/custom/rooms/ABC234");
  });
}, 30_000);
