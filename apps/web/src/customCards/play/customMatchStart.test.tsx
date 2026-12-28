// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BotSettings } from "@aegis/shared/bot/BotSettings";
import { AegisClient } from "@/App";
import { customCardsConfigurationStore } from "@/customCards/configuration/customCardsConfigurationStore";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import type { CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { I18nProvider } from "@/i18n/I18nProvider";
import type { AegisJoinOptions } from "@/net/types";

const roomRequest: CustomMatchRequest = {
  customBuild: { setId: "K7M4Q2XP", build: 3 },
  mode: "private_manual",
  deck: { name: "Tide", mainDeck: ["BT1-010"], eggDeck: ["BT1-001"] },
};

let request = roomRequest;

type PlayProps = { target: CustomPlayTarget; onStartMatch: (request: CustomMatchRequest) => void };
type GameProps = {
  joinOptions: AegisJoinOptions;
  startMode: string;
  botSettings?: BotSettings;
  onExit: (screen: string) => void;
  onRematch: (roomCode: string) => void;
};

vi.mock("@/design/PixelBackdrop", () => ({ PixelBackdrop: () => null }));
vi.mock("@/customCards/play/CustomPlayScreen", () => ({
  CustomPlayScreen: ({ target, onStartMatch }: PlayProps) => (
    <button data-testid="play" onClick={() => onStartMatch(request)}>
      {JSON.stringify(target)}
    </button>
  ),
}));
vi.mock("@/game/GameScreen", () => ({
  GameScreen: ({ joinOptions, startMode, botSettings, onExit, onRematch }: GameProps) => (
    <div>
      <output data-testid="match">{JSON.stringify({ startMode, botSettings, ...joinOptions })}</output>
      <button onClick={() => onExit("lobby")}>exit</button>
      <button onClick={() => onRematch("ABC234")}>rematch</button>
    </div>
  ),
}));

beforeEach(() => {
  request = roomRequest;
  customCardsConfigurationStore.reset();
  stubCustomCardsFetch({ "/custom-sets/configuration": { audience: "everyone", canUse: true, limits: {} } });
  window.history.replaceState(null, "", "/play/custom");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

function renderApp() {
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

const findPlay = () => screen.findByTestId("play", undefined, { timeout: 10_000 });

it("starts a custom match with its build and deck and returns to custom play", async () => {
  renderApp();
  fireEvent.click(await findPlay());
  const options = JSON.parse((await screen.findByTestId("match")).textContent!);
  expect(options).toMatchObject({
    startMode: "private_host",
    customBuild: "K7M4Q2XP:3",
    gameMode: "manual",
    bestOf: 1,
    deck: { mainDeck: ["BT1-010"], eggDeck: ["BT1-001"] },
  });
  fireEvent.click(screen.getByText("exit"));
  expect(JSON.parse((await findPlay()).textContent!)).toEqual({
    kind: "play",
    setId: "K7M4Q2XP",
    mode: "private_manual",
  });
  fireEvent.click(await findPlay());
  fireEvent.click(await screen.findByText("rematch"));
  expect(JSON.parse((await findPlay()).textContent!)).toMatchObject({ roomCode: "ABC234", hostsRoom: true });
  expect(window.location.pathname).toBe("/play/custom/rooms/ABC234");
}, 30_000);

it.each([
  [
    { mode: "queue", queueScope: "any_set" },
    { startMode: "casual", customQueue: "any" },
  ],
  [
    { mode: "queue", queueScope: "same_build" },
    { startMode: "casual", customQueue: "K7M4Q2XP:3" },
  ],
  [
    { mode: "bot", botDifficulty: "beginner" },
    { startMode: "bot", botSettings: { botDifficulty: "beginner", botStyle: "balanced" } },
  ],
] as const)(
  "starts the match with the choices in %o",
  async (choices, expected) => {
    request = { ...roomRequest, ...choices };
    renderApp();
    fireEvent.click(await findPlay());
    expect(JSON.parse((await screen.findByTestId("match")).textContent!)).toMatchObject({
      customBuild: "K7M4Q2XP:3",
      ...expected,
    });
  },
  30_000,
);
