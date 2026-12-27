// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import { CommunityMetaTable } from "@/screens/community/CommunityMetaTable";

const stats = { wins: 0, winrate: null, coverCardId: null, colors: [] };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("opens card usage only for archetypes with enough players", async () => {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
    Response.json(
      String(input).includes("/ranked/meta/cards")
        ? [{ cardId: "BT1-010", usage: 0.75 }]
        : [
            { ...stats, archetype: "greymon", games: 40, players: 12 },
            { ...stats, archetype: "garurumon", games: 40, players: 9 },
            { ...stats, archetype: "unknown", games: 90, players: 30 },
          ],
    ),
  );
  vi.stubGlobal("fetch", fetchMock);
  render(
    <I18nProvider>
      <CommunityMetaTable
        season={{ id: 3, startsAt: 0, endsAt: 1, finalized: false, formats: ["standard"], bestOf: [1, 3] }}
        format="standard"
      />
    </I18nProvider>,
  );
  const toggle = await screen.findByRole("button", { name: "Greymon" });
  expect(screen.queryByRole("button", { name: "Garurumon" })).toBeNull();
  expect(document.querySelectorAll("[aria-expanded]")).toHaveLength(1);
  fireEvent.click(toggle);
  expect(await screen.findByText("75%")).toBeTruthy();
  const cardsUrl = fetchMock.mock.calls.map(([input]) => String(input)).find((url) => url.includes("/meta/cards"));
  expect(cardsUrl).toContain("season=3&format=standard&archetype=greymon");
  fireEvent.click(toggle);
  expect(screen.queryByText("75%")).toBeNull();
});
