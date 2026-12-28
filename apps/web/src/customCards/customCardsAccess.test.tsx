// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AegisClient } from "@/App";
import { customCardsConfigurationStore } from "@/customCards/configuration/customCardsConfigurationStore";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { I18nProvider } from "@/i18n/I18nProvider";
import { PlayHeader } from "@/play/PlayHeader";
import { PlayTab } from "@/play/PlayTab";

vi.mock("@/design/PixelBackdrop", () => ({ PixelBackdrop: () => null }));
vi.mock("@/customCards/lab/BrowseSetsScreen", () => ({ BrowseSetsScreen: () => <p>browse sets</p> }));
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

  it("opens the sets a player browses in the Custom tab of the community", async () => {
    allowCustomCards(true);
    openApp("/community/custom");
    expect(await screen.findByText("browse sets", undefined, LAZY_SCREEN)).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Community" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Custom" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("tab", { name: "Roadmap" }));
    await waitFor(() => expect(window.location.pathname).toBe("/roadmap"));
  });

  it.each(["/community/custom", "/community/custom/lab"])(
    "sends a visitor without access from %s to the community",
    async (path) => {
      allowCustomCards(false);
      openApp(path);
      await waitFor(() => expect(window.location.pathname).toBe("/community"), LAZY_SCREEN);
    },
  );

  it("keeps a shared set page and a room invite open without access", async () => {
    allowCustomCards(false);
    openApp("/community/custom/sets/K7M4Q2XP");
    expect(await screen.findByText("set page K7M4Q2XP", undefined, LAZY_SCREEN)).toBeTruthy();
    await waitFor(() => expect(customCardsConfigurationStore.get()).toBeDefined());
    expect(window.location.pathname).toBe("/community/custom/sets/K7M4Q2XP");
    cleanup();
    openApp("/play/custom/rooms/ABC234");
    expect(await screen.findByText("room ABC234", undefined, LAZY_SCREEN)).toBeTruthy();
    expect(window.location.pathname).toBe("/play/custom/rooms/ABC234");
  });
}, 30_000);
