// @vitest-environment jsdom
import type { RankedSeason } from "@aegis/shared/ranked/RankedContracts";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import { RankedFormatCards } from "@/ranked/RankedFormatCards";

const SEASON: RankedSeason = { id: 2, startsAt: 0, endsAt: 1, finalized: false, formats: ["standard"], bestOf: [1, 3] };

function renderCards(season: RankedSeason) {
  render(
    <I18nProvider>
      <RankedFormatCards season={season} seasons={[season]} format="standard" />
    </I18nProvider>,
  );
}

afterEach(cleanup);

it("states the series rule next to the single-game rule when the season offers best of three", () => {
  renderCards(SEASON);

  expect(screen.getByText(/^BO1 · 48 minutes/)).toBeTruthy();
  expect(screen.getByText(/^BO3 · 48 minutes per game/)).toBeTruthy();
});

it.each<{ source: string; bestOf: RankedSeason["bestOf"] | undefined }>([
  { source: "the season offers best of one", bestOf: [1] },
  { source: "an older server sends no match lengths", bestOf: undefined },
])("states only the single-game rule when $source", ({ bestOf }) => {
  renderCards({ ...SEASON, id: 1, bestOf } as RankedSeason);

  expect(screen.getByText(/^BO1 · 48 minutes/)).toBeTruthy();
  expect(screen.queryByText(/^BO3/)).toBeNull();
});
