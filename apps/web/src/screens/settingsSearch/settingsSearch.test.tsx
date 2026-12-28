// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { grandEntrancePreference } from "@/game/grandEntrance/grandEntrancePreference";
import { I18nProvider } from "@/i18n";
import { Settings } from "@/screens/Settings";

const player = { name: "Guest Tamer", color: "Blue", shards: 0, guestAvatarId: null };

function searchSettings(value: string) {
  fireEvent.change(screen.getByRole("searchbox"), { target: { value } });
}

function getVisibleSections() {
  return screen.getAllByRole("region").map((section) => section.id);
}

function getSectionLinks() {
  const navigation = screen.getByRole("navigation", { name: "Preferences sections" });
  return within(navigation)
    .getAllByRole("link")
    .map((link) => link.textContent);
}

describe("settings search", () => {
  beforeEach(() => {
    render(
      <I18nProvider>
        <Settings player={player} account={null} dark={false} onToggleDark={() => undefined} />
      </I18nProvider>,
    );
  });

  afterEach(() => {
    cleanup();
    grandEntrancePreference.setEnabled(true);
    localStorage.clear();
  });

  it("keeps only the matching rows and their section", () => {
    searchSettings("  MOVE   buttons ");

    expect(screen.getByRole("switch", { name: /^Move left and Move right buttons/ })).toBeTruthy();
    expect(screen.queryByRole("switch", { name: /^Sideways security/ })).toBeNull();
    expect(getVisibleSections()).toEqual(["settings-arena-accessibility"]);
    expect(getSectionLinks()).toEqual(["Board"]);
  });

  it("matches the words of a description and ignores accents", () => {
    searchSettings("overflowíng");

    expect(screen.getByRole("switch", { name: /^Field scroll arrows/ })).toBeTruthy();
    expect(screen.getAllByRole("switch")).toHaveLength(1);
  });

  it("shows a whole section when its title matches", () => {
    searchSettings("sound & music");

    expect(getVisibleSections()).toEqual(["settings-sound"]);
    expect(screen.getByRole("switch", { name: /^Tab title alert/ })).toBeTruthy();
  });

  it("shows only the group whose title matches", () => {
    searchSettings("board hand");

    expect(screen.getByRole("group", { name: "Hand" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: /^Keep hand sorted/ })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Animations" })).toBeNull();
  });

  it("filters rows that appear while the search is active", async () => {
    searchSettings("special animation");
    expect(screen.queryByRole("switch", { name: /^Pixel render/ })).toBeNull();

    fireEvent.click(screen.getByRole("switch", { name: /^Grand entrances/ }));
    fireEvent.click(screen.getByRole("switch", { name: /^Grand entrances/ }));
    await Promise.resolve();

    expect(screen.queryByRole("switch", { name: /^Pixel render/ })).toBeNull();
  });

  it("says when nothing matches and restores every setting once cleared", () => {
    const allSections = getVisibleSections();
    const allLinks = getSectionLinks();

    searchSettings("zzz");
    expect(screen.getByRole("status").textContent).toBe("No settings match your search.");
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Preferences sections" })).toBeNull();

    searchSettings("");
    expect(getVisibleSections()).toEqual(allSections);
    expect(getSectionLinks()).toEqual(allLinks);
  });
});
