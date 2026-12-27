// @vitest-environment jsdom
import { GameState, PlayerState } from "@aegis/shared";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GameScreen } from "@/game/GameScreen";
import { I18nProvider } from "@/i18n";
import type { UseRoomResult } from "@/net/useRoom";

const connection = vi.hoisted(() => ({ current: {} as Partial<UseRoomResult> }));

vi.mock("../net/useRoom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../net/useRoom")>()),
  useRoom: () => connection.current,
}));
vi.mock("../net/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../net/client")>()),
  joinWithBot: () => Promise.resolve(),
}));

const idle = {
  rollbackCount: 0,
  events: [],
  batches: [],
  snapshots: [],
  decision: undefined,
  error: undefined,
  acknowledgeDecision: () => undefined,
  roomCode: "",
  patchVersion: 0,
  seriesSeat: undefined,
};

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

function seatedState() {
  const state = new GameState();
  for (const seat of [0, 1] as const) {
    const player = new PlayerState();
    player.seat = seat;
    player.sessionId = `session-${seat}`;
    player.displayName = seat === 0 ? "Tai" : "Craniamon";
    state.players.push(player);
  }
  return state;
}

it("keeps one intro on screen while the bot match connects", () => {
  const view = () => (
    <I18nProvider>
      <GameScreen
        joinOptions={{ displayName: "Tai", deck: { mainDeck: [], eggDeck: [] } }}
        identityColor="Blue"
        startMode="bot"
        onExit={() => undefined}
      />
    </I18nProvider>
  );
  connection.current = { ...idle, room: undefined, status: "connecting", state: undefined, sessionId: undefined };
  const { rerender } = render(view());
  const intro = screen.getByTestId("match-intro");
  const opponent = screen.getByTestId("match-intro-opponent");
  expect(opponent.dataset.pending).toBe("true");

  const room = {
    roomId: "bot-room",
    sessionId: "session-0",
    state: new GameState(),
    connection: { isOpen: true },
    send: () => undefined,
    onMessage: () => () => undefined,
  } as unknown as UseRoomResult["room"];
  connection.current = { ...idle, room, status: "connected", state: undefined, sessionId: "session-0" };
  rerender(view());
  expect(screen.getByTestId("match-intro")).toBe(intro);

  connection.current = { ...idle, room, status: "connected", state: seatedState(), sessionId: "session-0" };
  rerender(view());
  expect(screen.getByTestId("match-intro")).toBe(intro);
  expect(screen.getByTestId("match-intro-opponent")).toBe(opponent);
  expect(opponent.textContent).toContain("Craniamon");
});
