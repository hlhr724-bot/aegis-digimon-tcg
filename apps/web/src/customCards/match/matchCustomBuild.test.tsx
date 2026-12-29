import { CardInstance } from "@aegis/shared/schema/CardInstance";
import { GameState } from "@aegis/shared/schema/GameState";
import { PlayerState } from "@aegis/shared/schema/PlayerState";
import { Phase } from "@aegis/shared/schema/enums";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createCustomBuildPayload } from "@/customCards/testkit/createCustomBuildPayload";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { GameScreen } from "@/game/GameScreen";
import { I18nProvider } from "@/i18n/I18nProvider";
import type { AegisRoom } from "@/net/client";

vi.mock("@/game/screen/hooks/useNothingToDoPrompts", () => ({ useNothingToDoPrompts: () => undefined }));

beforeEach(() => {
  localStorage.setItem("aegis.locale", "en");
  vi.stubGlobal("matchMedia", (query: string) => ({
    media: query,
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type MatchParams = { build: number; customBuild?: string; hasFailed?: boolean };

function openMatch({ build, customBuild = `K7M4Q2XP:${build}`, hasFailed = false }: MatchParams) {
  const state = new GameState();
  state.phase = Phase.Main;
  state.customBuild = customBuild;
  for (const seat of [0, 1] as const) {
    const player = new PlayerState();
    player.seat = seat;
    player.sessionId = `session-${seat}`;
    state.players.push(player);
  }
  const card = new CardInstance();
  card.instanceId = "custom";
  card.cardId = createCustomBuildPayload({ build }).cards[0]!.definition.cardId;
  state.players[0]!.hand.push(card);
  if (hasFailed) {
    state.gameOver = true;
    state.winnerSeat = -1;
    state.customFailureReason = "recursion_depth";
    state.customFailureCardId = card.cardId;
  }
  const room = {
    state,
    connection: { isOpen: true },
    send: () => undefined,
    onMessage: () => () => undefined,
  } as unknown as AegisRoom;
  render(
    <I18nProvider>
      <GameScreen
        joinOptions={{ displayName: "Player", deck: { mainDeck: [], eggDeck: [] } }}
        identityColor="Blue"
        onExit={() => undefined}
        demoConnection={{
          room,
          status: "connected",
          error: undefined,
          decision: undefined,
          state,
          events: [],
          acknowledgeDecision: () => undefined,
          sessionId: "session-0",
          roomCode: "",
        }}
      />
    </I18nProvider>,
  );
}

const countHandMarks = () => screen.getByTestId("hand").querySelectorAll("[data-custom-mark]").length;

it("turns the cards of a custom match from backs into real cards when the build arrives", async () => {
  const fetchStub = stubCustomCardsFetch({ "/builds/31": createCustomBuildPayload({ build: 31 }) });
  openMatch({ build: 31 });
  expect(countHandMarks()).toBe(0);
  await waitFor(() => expect(countHandMarks()).toBe(1));
  expect(fetchStub.mock.calls.filter(([url]) => String(url).endsWith("/builds/31"))).toHaveLength(1);
});

it("offers another try when the build does not load", async () => {
  stubCustomCardsFetch({});
  openMatch({ build: 32 });
  const retry = await screen.findByRole("button", { name: "Try again" });
  stubCustomCardsFetch({ "/builds/32": createCustomBuildPayload({ build: 32 }) });
  fireEvent.click(retry);
  await waitFor(() => expect(countHandMarks()).toBe(1));
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
});

it("loads both sets of an open-queue match and names them", async () => {
  const other = createCustomBuildPayload({ setId: "BBBBBBBB", build: 34, version: 7, name: "Ember Court" });
  const fetchStub = stubCustomCardsFetch({
    "/builds/33": createCustomBuildPayload({ build: 33 }),
    "/builds/34": other,
  });
  openMatch({ build: 33, customBuild: "K7M4Q2XP:33,BBBBBBBB:34" });
  await waitFor(() => expect(countHandMarks()).toBe(1));
  expect(await screen.findByText("Ember Court")).toBeTruthy();
  expect(screen.getByText("Tidebreak Rebellion")).toBeTruthy();
  expect(screen.getByText("v7")).toBeTruthy();
  expect(fetchStub.mock.calls.filter(([url]) => /\/builds\/3[34]$/.test(String(url)))).toHaveLength(2);
});

it("names the card that stopped the match on the result screen", async () => {
  stubCustomCardsFetch({ "/builds/35": createCustomBuildPayload({ build: 35 }) });
  openMatch({ build: 35, hasFailed: true });
  expect(await screen.findByText("A custom card stopped this match")).toBeTruthy();
  expect(await screen.findByText(/Tide Card 6 .* failed\. The effect kept triggering itself/)).toBeTruthy();
});
