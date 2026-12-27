// @vitest-environment jsdom
import { GameState, Phase, PlayerState, type ServerEvent } from "@aegis/shared";
import { ROOM_TYPE_BOT } from "@aegis/shared/protocol/messages";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";
import { GameScreen } from "@/game/GameScreen";
import { DEFAULT_PACING, setBasePacing } from "@/game/pacing";
import { joinWithBot } from "@/net/client";
import { snapshotGameState, type StateSnapshot } from "@/net/presentedState";
import { singleServerBatch, type ServerBatch } from "@/net/serverBatches";

vi.mock("@/design/sound", () => ({
  playSound: vi.fn<(kind: string) => void>(),
  setMusicClimax: vi.fn<(active: boolean) => void>(),
  startMusic: vi.fn<() => void>(),
  stopMusic: vi.fn<() => void>(),
}));

vi.mock("@/net/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/net/client")>()),
  joinWithBot: vi.fn<typeof joinWithBot>(),
}));

type RematchArguments = Parameters<NonNullable<Parameters<typeof GameScreen>[0]["onRematch"]>>;

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  setBasePacing(DEFAULT_PACING);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  setBasePacing(DEFAULT_PACING);
});

function finishedBotMatch() {
  const state = new GameState();
  state.stateVersion = 1;
  state.phase = Phase.Main;
  state.turnSeat = 0;
  state.turnCount = 5;
  for (const seat of [0, 1] as const) {
    const player = new PlayerState();
    player.seat = seat;
    player.sessionId = `session-${seat}`;
    player.displayName = seat === 0 ? "You" : "Bot";
    player.deckCount = 30;
    player.securityCount = seat === 0 ? 0 : 3;
    state.players.push(player);
  }
  const snapshots: StateSnapshot[] = [{ stateVersion: 1, state: snapshotGameState(state) }];
  const gameOver: ServerEvent = { kind: "gameOver", result: { outcome: "win", winnerSeat: 1 }, reason: "security" };
  state.gameOver = true;
  state.winnerSeat = 1;
  state.stateVersion = 2;
  snapshots.push({ stateVersion: 2, state: snapshotGameState(state) });
  const batches: ServerBatch[] = [singleServerBatch([gameOver], 2)];
  return { state, snapshots, batches };
}

type RenderParams = { offersSameBotDeckRematch: boolean; seatedBotDeckId: string | undefined };

function fakeBotRoom(state: GameState) {
  return {
    roomId: "bot-room",
    name: ROOM_TYPE_BOT,
    state,
    send: () => undefined,
    onMessage: () => () => undefined,
  };
}

async function renderFinishedBotMatch({ offersSameBotDeckRematch, seatedBotDeckId }: RenderParams) {
  vi.mocked(joinWithBot).mockResolvedValue(seatedBotDeckId);
  const { state, snapshots, batches } = finishedBotMatch();
  const rematches: RematchArguments[] = [];
  const botRoom = fakeBotRoom(state);
  render(
    <I18nProvider>
      <GameScreen
        startMode="bot"
        offersSameBotDeckRematch={offersSameBotDeckRematch}
        joinOptions={{ displayName: "You", deck: { mainDeck: [], eggDeck: [] } }}
        identityColor="Blue"
        onExit={() => undefined}
        onRematch={(...rematch) => rematches.push(rematch)}
        demoConnection={{
          room: botRoom as never,
          status: "connected",
          error: undefined,
          state,
          events: batches.flatMap((batch) => batch.events),
          batches,
          snapshots,
          decision: undefined,
          acknowledgeDecision: () => undefined,
          sessionId: "session-0",
          roomCode: "",
        }}
      />
    </I18nProvider>,
  );
  await act(async () => vi.advanceTimersByTimeAsync(0));
  for (let elapsed = 0; elapsed < 30_000 && !document.querySelector(".game-result"); elapsed += 32) {
    await act(async () => vi.advanceTimersByTimeAsync(32));
  }
  expect(document.querySelector(".game-result")).not.toBeNull();
  return rematches;
}

it("rematches the bot deck the server seated or draws a new random deck", async () => {
  const rematches = await renderFinishedBotMatch({ offersSameBotDeckRematch: true, seatedBotDeckId: "seated-preset" });

  expect(joinWithBot).toHaveBeenCalledWith("bot-room", undefined, undefined);
  fireEvent.click(screen.getByRole("button", { name: "Rematch same deck" }));
  fireEvent.click(screen.getByRole("button", { name: "New random deck" }));

  expect(rematches.map((rematch) => rematch[6])).toEqual(["seated-preset", undefined]);
  expect(rematches.map((rematch) => rematch[5])).toEqual(["bot", "bot"]);
});

it.each([
  { offersSameBotDeckRematch: false, seatedBotDeckId: "seated-preset" },
  { offersSameBotDeckRematch: true, seatedBotDeckId: undefined },
])("keeps the single rematch for %o", async (params) => {
  const rematches = await renderFinishedBotMatch(params);

  expect(screen.queryByRole("button", { name: "Rematch same deck" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Find rematch" }));

  expect(rematches.map((rematch) => rematch[6])).toEqual([undefined]);
});
