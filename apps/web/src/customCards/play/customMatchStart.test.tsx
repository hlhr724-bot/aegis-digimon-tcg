import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import type { BotSettings } from "@aegis/shared/bot/BotSettings";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { GameMode } from "@aegis/shared/manual/GameMode";
import { MATCH_TIMER_START_SECONDS } from "@aegis/shared/matchTimer";
import { PrivateTurnOrder } from "@aegis/shared/protocol/PrivateTurnOrder";
import { AegisClient } from "@/App";
import { customCardsConfigurationStore } from "@/customCards/configuration/customCardsConfigurationStore";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import type { CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { FAMOUS_DECKS } from "@/game/famousDecks";
import { I18nProvider } from "@/i18n/I18nProvider";
import type { AegisJoinOptions } from "@/net/types";

const roomRequest: CustomMatchRequest = {
  customBuild: { setId: "K7M4Q2XP", build: 3 },
  mode: "private_manual",
  deck: { name: "Tide", mainDeck: ["BT1-010"], eggDeck: ["BT1-001"] },
};

const officialDeck = FAMOUS_DECKS[0]!;

let request = roomRequest;

type PlayProps = {
  target: CustomPlayTarget;
  onStartMatch: (request: CustomMatchRequest) => void;
  children: ReactNode;
};
type GameProps = {
  joinOptions: AegisJoinOptions;
  startMode: string;
  botSettings?: BotSettings;
  onExit: (screen: string) => void;
  onRematch: (roomCode: string) => void;
};

vi.mock("@/design/PixelBackdrop", () => ({ PixelBackdrop: () => null }));
vi.mock("@/customCards/play/CustomMatchSetup", () => ({
  CustomMatchSetup: ({ target, onStartMatch, children }: PlayProps) => (
    <>
      {children}
      <button data-testid="play" onClick={() => onStartMatch(request)}>
        {JSON.stringify(target)}
      </button>
    </>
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
        decks={[officialDeck]}
        activeDeckId={officialDeck.id}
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
const readMatch = async () => JSON.parse((await screen.findByTestId("match")).textContent!);

async function openOfficialRoomSettings() {
  fireEvent.click(await screen.findByRole("button", { name: /^Private Match/ }, { timeout: 10_000 }));
  fireEvent.click(screen.getByText("Advanced settings"));
}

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
  expect(window.location.pathname).toBe("/play/custom/sets/K7M4Q2XP/private_manual");
  fireEvent.click(await findPlay());
  fireEvent.click(await screen.findByText("rematch"));
  expect(JSON.parse((await findPlay()).textContent!)).toMatchObject({ roomCode: "ABC234", hostsRoom: true });
  expect(window.location.pathname).toBe("/play/custom/rooms/ABC234");
}, 30_000);

it("opens a play link with its setup and changes the mode without adding browser history", async () => {
  const path = "/play/custom/sets/K7M4Q2XP/3/showcase/tide/bot";
  window.history.replaceState(null, "", path);
  renderApp();
  const target = { kind: "play", setId: "K7M4Q2XP", build: 3, deckId: "tide", isShowcase: true };
  expect(JSON.parse((await findPlay()).textContent!)).toEqual({ ...target, mode: CustomPlayMode.BOT.value });
  const historyLength = window.history.length;
  fireEvent.click(screen.getByRole("button", { name: /^Quick Match/ }));
  expect(JSON.parse((await findPlay()).textContent!)).toEqual({ ...target, mode: CustomPlayMode.QUEUE.value });
  expect(window.history.length).toBe(historyLength);
  expect(window.location.pathname).toBe(path);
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

it("starts a custom room without the official settings its screen hides and keeps them for official rooms", async () => {
  const switches = [
    "Require approval",
    "Spectators can see hands",
    "Spectators can chat with players",
    "Allow rollback",
    "Match timer",
  ];
  const officialRoom = {
    requireApproval: true,
    spectatorsSeeHands: true,
    spectatorsCanChat: true,
    allowRollback: true,
    matchTimer: false,
    turnOrder: PrivateTurnOrder.HOST_FIRST.value,
  };
  window.history.replaceState(null, "", "/play");
  request = { ...roomRequest, mode: CustomPlayMode.PRIVATE_AUTOMATIC.value };
  renderApp();
  await openOfficialRoomSettings();
  fireEvent.change(screen.getByLabelText("Turn order"), { target: { value: PrivateTurnOrder.HOST_FIRST.value } });
  fireEvent.change(screen.getByLabelText("Starting time"), { target: { value: "600" } });
  for (const name of switches) {
    fireEvent.click(screen.getByRole("switch", { name }));
  }
  fireEvent.click(screen.getByRole("radio", { name: "Custom" }));
  fireEvent.click(await findPlay());
  const customRoom = await readMatch();
  expect(customRoom).toMatchObject({
    startMode: "private_host",
    customBuild: "K7M4Q2XP:3",
    allowRollback: false,
    matchTimer: true,
    timerStartSeconds: MATCH_TIMER_START_SECONDS,
  });
  for (const setting of ["requireApproval", "spectatorsSeeHands", "spectatorsCanChat", "turnOrder"]) {
    expect(customRoom).not.toHaveProperty(setting);
  }

  fireEvent.click(screen.getByText("exit"));
  await findPlay();
  fireEvent.click(screen.getByRole("radio", { name: "Digimon Card Game" }));
  expect((await screen.findByRole("switch", { name: "Spectators can see hands" })).getAttribute("aria-checked")).toBe(
    "true",
  );
  fireEvent.click(screen.getByRole("button", { name: "Create Room" }));
  expect(await readMatch()).toMatchObject({ startMode: "private_host", timerStartSeconds: 600, ...officialRoom });
}, 30_000);

it("keeps the official manual mode after a rematch in a custom room", async () => {
  window.history.replaceState(null, "", "/play");
  request = { ...roomRequest, mode: CustomPlayMode.PRIVATE_AUTOMATIC.value };
  renderApp();
  await openOfficialRoomSettings();
  fireEvent.click(screen.getByRole("switch", { name: "Game mode" }));
  fireEvent.click(screen.getByRole("radio", { name: "Custom" }));
  fireEvent.click(await findPlay());
  expect(await readMatch()).toMatchObject({ gameMode: GameMode.AUTOMATIC.value });
  fireEvent.click(screen.getByText("rematch"));
  await findPlay();
  fireEvent.click(screen.getByRole("radio", { name: "Digimon Card Game" }));
  fireEvent.click(await screen.findByRole("button", { name: "Create Room" }));
  expect(await readMatch()).toMatchObject({ gameMode: GameMode.MANUAL.value });
}, 30_000);
