// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { CommunityPlayer } from "@aegis/shared/decks/CommunityPlayer";
import { communityApi } from "@/community/client";
import { I18nProvider } from "@/i18n";
import { en } from "@/i18n/en";
import { CommunityPlayerPage } from "@/screens/community/CommunityPlayerPage";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const player: CommunityPlayer = {
  id: "account-1",
  displayName: "Gotsumon",
  avatarUrl: null,
  avatarId: null,
  memberSince: Date.UTC(2025, 2, 15),
  equippedRankedTier: null,
  totals: { likes: 12, copies: 3 },
  favoriteCardId: null,
  showcaseDeck: null,
  decks: [
    {
      id: "deck-1",
      name: "Jesmon Blitz",
      author: { id: "account-1", displayName: "Gotsumon" },
      colors: ["Red"],
      coverCardId: null,
      likeCount: 2,
      copyCount: 1,
      likedByMe: false,
      hasGuide: false,
      legal: true,
      publishedAt: 1,
      updatedAt: 1,
    },
  ],
};

function renderPage(onOpenDeck = vi.fn<(id: string) => void>()) {
  render(
    <I18nProvider>
      <CommunityPlayerPage
        playerId="account-1"
        signedIn={false}
        accountId={undefined}
        onBack={() => undefined}
        onOpenDeck={onOpenDeck}
        onPlay={() => undefined}
        onCopy={() => undefined}
      />
    </I18nProvider>,
  );
  return onOpenDeck;
}

describe("CommunityPlayerPage", () => {
  it("shows the player's name and public decks", async () => {
    vi.spyOn(communityApi, "player").mockResolvedValue(player);
    const onOpenDeck = renderPage();
    expect(await screen.findByRole("heading", { name: "Gotsumon" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Jesmon Blitz" }));
    expect(onOpenDeck).toHaveBeenCalledWith("deck-1");
  });

  it("shows member since, totals and the showcase deck, without stats the player keeps private", async () => {
    const showcase = { ...player.decks[0]!, id: "deck-2", name: "Showcase Pick" };
    vi.spyOn(communityApi, "player").mockResolvedValue({ ...player, showcaseDeck: showcase });
    const onOpenDeck = renderPage();
    expect(await screen.findByText("Member since March 2025")).toBeTruthy();
    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByRole("heading", { name: en["publicProfile.showcase"] })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: en["publicProfile.statsTitle"] })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Showcase Pick" }));
    expect(onOpenDeck).toHaveBeenCalledWith("deck-2");
  });

  it("frames the avatar with the equipped ranked reward", async () => {
    vi.spyOn(communityApi, "player").mockResolvedValue({ ...player, equippedRankedTier: "gold" });
    renderPage();
    await screen.findByRole("heading", { name: "Gotsumon" });
    const frame = document.querySelector(".community-player-hero__avatar");
    expect(frame?.classList.contains("ranked-equipped")).toBe(true);
    expect(frame?.getAttribute("data-tier")).toBe("gold");
  });

  it("keeps the plain avatar ring without a ranked reward", async () => {
    vi.spyOn(communityApi, "player").mockResolvedValue(player);
    renderPage();
    await screen.findByRole("heading", { name: "Gotsumon" });
    const frame = document.querySelector(".community-player-hero__avatar");
    expect(frame?.classList.contains("ranked-equipped")).toBe(false);
    expect(frame?.hasAttribute("data-tier")).toBe(false);
  });

  it("shows stats when the player made them public", async () => {
    vi.spyOn(communityApi, "player").mockResolvedValue({
      ...player,
      stats: {
        matches: 4,
        wins: 3,
        losses: 1,
        draws: 0,
        rankedWins: 2,
        rankedLosses: 1,
        rankedDraws: 0,
        rankedBestOfThreeWins: 1,
        rankedBestOfThreeLosses: 0,
        rankedBestOfThreeDraws: 0,
        tournamentsPlayed: 1,
        tournamentsWon: 1,
      },
      trophies: [],
    });
    renderPage();
    expect(await screen.findByRole("heading", { name: en["publicProfile.statsTitle"] })).toBeTruthy();
    expect(screen.getByText("75%")).toBeTruthy();
    expect(screen.getByText("2–1–0")).toBeTruthy();
    const split = [...document.querySelectorAll(".community-player-stats__list div")].map((row) => row.textContent);
    expect(split).toContain(`${en["publicProfile.ranked"]} · Best of 11–1–0`);
    expect(split).toContain(`${en["publicProfile.ranked"]} · Best of 31–0–0`);
  });

  it("says when the player has no public decks", async () => {
    vi.spyOn(communityApi, "player").mockResolvedValue({ ...player, decks: [] });
    renderPage();
    expect(await screen.findByText(en["community.playerNoDecks"])).toBeTruthy();
  });

  it("says when the player cannot be found", async () => {
    vi.spyOn(communityApi, "player").mockRejectedValue(new Error("404"));
    renderPage();
    expect(await screen.findByText(en["community.playerNotFound"])).toBeTruthy();
  });
});
