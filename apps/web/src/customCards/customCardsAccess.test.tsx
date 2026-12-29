// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AegisClient } from "@/App";
import { customCardsConfigurationStore } from "@/customCards/configuration/customCardsConfigurationStore";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { I18nProvider } from "@/i18n/I18nProvider";

vi.mock("@/design/PixelBackdrop", () => ({ PixelBackdrop: () => null }));
vi.mock("@/customCards/lab/BrowseSetsScreen", () => ({ BrowseSetsScreen: () => <p>browse sets</p> }));
vi.mock("@/customCards/lab/SetPageScreen", () => ({
  SetPageScreen: ({ setId }: { setId: string }) => <p>set page {setId}</p>,
}));
vi.mock("@/customCards/play/CustomMatchSetup", () => ({
  CustomMatchSetup: ({ target, children }: { target: { roomCode?: string }; children: React.ReactNode }) => (
    <>
      {children}
      <p>room {target.roomCode ?? "none"}</p>
    </>
  ),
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

describe("access to custom cards", () => {
  it("uses the existing match setup for Custom and asks for access once", async () => {
    const fetchStub = allowCustomCards(true);
    openApp("/play");
    const custom = await screen.findByRole("radio", { name: "Custom" }, LAZY_SCREEN);
    expect(screen.queryByRole("tab", { name: "Custom" })).toBeNull();
    expect(screen.getByRole("tab", { name: "Match" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("button", { name: /^Quick Match/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(custom);
    expect(await screen.findByText("room none", undefined, LAZY_SCREEN)).toBeTruthy();
    expect(window.location.pathname).toBe("/play");
    expect(screen.getByRole("radio", { name: "Custom" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.queryByRole("button", { name: "Enter queue" })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Digimon Card Game" }));
    expect(screen.queryByText("room none")).toBeNull();
    expect(fetchStub.mock.calls.filter(([url]) => String(url).includes("/custom-sets/configuration"))).toHaveLength(1);
  });

  it("hides the Custom format when the server refuses or fails", async () => {
    allowCustomCards(false);
    openApp("/play");
    await screen.findByRole("button", { name: /^Quick Match/ }, LAZY_SCREEN);
    await waitFor(() => expect(customCardsConfigurationStore.get()?.canUse).toBe(false));
    expect(screen.queryByRole("radio", { name: "Custom" })).toBeNull();
    cleanup();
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
