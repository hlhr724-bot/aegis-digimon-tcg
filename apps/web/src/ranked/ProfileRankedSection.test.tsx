// @vitest-environment jsdom
import type { RankedLeaderboard, RankedStanding } from "@aegis/shared/ranked/RankedContracts";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import { ProfileRankedSection } from "@/ranked/ProfileRankedSection";

const STANDING: RankedStanding = {
  accountId: "account-1",
  displayName: "Vinicius",
  position: 7,
  rating: 1540,
  peakRating: 1602,
  tier: "gold",
  region: null,
  wins: 21,
  losses: 9,
  draws: 1,
  games: 31,
  winrate: 0.7,
  provisional: false,
};

function stubLeaderboard(mine: RankedStanding | null, status = 200) {
  const board: RankedLeaderboard = {
    season: { id: 2, startsAt: 0, endsAt: 1, finalized: false, formats: ["standard"], bestOf: [1, 3] },
    entries: [],
    mine,
    page: 1,
    total: 0,
  };
  const fetcher = vi.fn<typeof fetch>(
    async () =>
      new Response(JSON.stringify(status === 200 ? board : { error: "ranked_unavailable" }), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
  );
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

function renderSection() {
  render(
    <I18nProvider>
      <ProfileRankedSection />
    </I18nProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("shows the player's current season figures with a link to the ranked page", async () => {
  const fetcher = stubLeaderboard(STANDING);
  renderSection();

  const section = await screen.findByRole("region", { name: "Ranked season" });
  expect(fetcher).toHaveBeenCalledWith(expect.stringContaining("/ranked/leaderboard"), expect.anything());
  expect(section.textContent).toContain("Gold");
  expect(section.textContent).toContain("1,540");
  expect(section.textContent).toContain("#7");
  expect(section.textContent).toContain("21 / 9 / 1");
  expect(section.textContent).toContain("70%");
  expect(section.textContent).toContain("1,602");
  expect(screen.getByRole("link", { name: "View ranked details" }).getAttribute("href")).toBe("/ranked");
});

it("shows the season record in total and split into best of 1 and best of 3", async () => {
  stubLeaderboard({
    ...STANDING,
    bestOfRecords: [
      { bestOf: 1, wins: 15, losses: 6, draws: 1 },
      { bestOf: 3, wins: 6, losses: 3, draws: 0 },
    ],
  });
  renderSection();

  const section = await screen.findByRole("region", { name: "Ranked season" });
  expect(section.textContent).toContain("21 / 9 / 1");
  expect(section.textContent).toContain("Best of 1: 15 / 6 / 1");
  expect(section.textContent).toContain("Best of 3: 6 / 3 / 0");
});

it("shows only the total record when the season has no best-of split", async () => {
  stubLeaderboard(STANDING);
  renderSection();

  const section = await screen.findByRole("region", { name: "Ranked season" });
  expect(section.textContent).toContain("21 / 9 / 1");
  expect(section.textContent).not.toContain("Best of");
});

it("shows the player's record for each ranked format of the season", async () => {
  const season = { id: 2, startsAt: 0, endsAt: 1, finalized: false, formats: ["standard", "pauper"] };
  const pauper = { ...STANDING, rating: 1120, wins: 4, losses: 2, draws: 0 };
  const fetcher = vi.fn<typeof fetch>(async (input) => {
    const mine = String(input).includes("format=pauper") ? pauper : STANDING;
    return new Response(JSON.stringify({ season, entries: [], mine, page: 1, total: 0 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetcher);
  renderSection();

  const standardSection = await screen.findByRole("region", { name: "Ranked season · Standard" });
  const pauperSection = await screen.findByRole("region", { name: "Ranked season · Pauper · C / U" });
  expect(standardSection.textContent).toContain("21 / 9 / 1");
  expect(standardSection.textContent).toContain("1,540");
  expect(pauperSection.textContent).toContain("4 / 2 / 0");
  expect(pauperSection.textContent).toContain("1,120");
  expect(screen.getAllByRole("region")).toHaveLength(2);
});

it("shows an empty state with the ranked link instead of zeros before the first ranked game", async () => {
  stubLeaderboard(null);
  renderSection();

  expect(await screen.findByText("Not yet ranked this season")).toBeTruthy();
  expect(screen.getByRole("link", { name: "View ranked details" })).toBeTruthy();
  expect(screen.queryByText("Rating")).toBeNull();
});

it("hides the section when ranked play is unavailable", async () => {
  const fetcher = stubLeaderboard(null, 404);
  renderSection();

  await waitFor(() => expect(fetcher).toHaveBeenCalled());
  expect(screen.queryByRole("region", { name: "Ranked season" })).toBeNull();
});
