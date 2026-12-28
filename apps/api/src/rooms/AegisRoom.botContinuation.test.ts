import { afterEach, describe, expect, it, vi } from "vitest";
import { ClientState, CloseCode, type Client } from "colyseus";
import { Phase, type Intent, type Seat } from "@aegis/shared";
import { CONTINUE_VS_BOT_CHANNEL } from "@aegis/shared/protocol/continueVsBotChannel";
import { PAGE_EXIT_CLOSE_CODE, PAGE_EXIT_GRACE_SECONDS } from "@aegis/shared/protocol/pageExitCloseCode";
import { AegisRoom } from "#api/rooms/AegisRoom";
import { RED_DECK, BLUE_DECK } from "#api/engine/testDecks";
import fixture from "#api/engine/scenarios/matchRollback.fixture";
import type { GameEngine } from "#api/engine/GameEngine";
import type { BotPlayer } from "#api/bot/BotPlayer";

const rooms: AegisRoom[] = [];

async function idle() {
  await new Promise<void>((resolve) => setImmediate(resolve));
  await new Promise<void>((resolve) => setImmediate(resolve));
}
function engine(room: AegisRoom): GameEngine {
  return Reflect.get(room, "engine");
}
function bots(room: AegisRoom): (BotPlayer | undefined)[] {
  return Reflect.get(room, "bots");
}
function send(room: AegisRoom, seat: Seat, intent: Intent) {
  return Reflect.get(room, "applyLoggedIntent").call(room, seat, intent);
}
async function start(options: Record<string, unknown> = {}) {
  const room = new AegisRoom();
  Reflect.get(room, "__init").call(room);
  room.setPatchRate(null);
  rooms.push(room);
  room.lock = vi.fn<typeof room.lock>(async () => {});
  room.unlock = vi.fn<typeof room.unlock>(async () => {});
  room.setMatchmaking = vi.fn<typeof room.setMatchmaking>(async () => {});
  room.broadcast = vi.fn<typeof room.broadcast>(() => true) as AegisRoom["broadcast"];
  Reflect.set(room, "accounts", () => ({ recordRecentMatch: async () => {} }));
  const recordedResults = vi.fn<() => Promise<void>>(async () => {});
  Reflect.set(room, "recordRecentResults", recordedResults);
  Reflect.set(room, "recordAuthoritativeResult", async () => {});
  const messageSpy = vi.spyOn(room, "onMessage");
  await room.onCreate({ seed: 0, ...options });
  const clients = [0, 1].map(
    (seat) =>
      ({
        sessionId: `seat-${seat}`,
        state: ClientState.JOINED,
        send: vi.fn<Client["send"]>(),
        raw: vi.fn<Client["raw"]>(),
        enqueueRaw: vi.fn<Client["enqueueRaw"]>(),
      }) as unknown as Client,
  );
  for (const [seat, client] of clients.entries()) {
    room.clients.push(client);
    room.onJoin(client, { displayName: `Player ${seat}`, deck: seat === 0 ? RED_DECK : BLUE_DECK });
  }
  Reflect.set(room, "scenarioFixture", structuredClone(fixture));
  Reflect.get(room, "startScenarioNow").call(room);
  await idle();
  const callback: unknown = messageSpy.mock.calls.find(([type]) => type === "*")![1];
  if (typeof callback !== "function") throw new Error("Missing intent message handler");
  return {
    room,
    clients,
    recordedResults,
    receive: async (client: Client, type: string, payload?: unknown) => {
      callback(client, type, payload);
      await vi.waitFor(() => expect(room.state.rollbackBusy).toBe(false), { timeout: 15_000 });
      await idle();
    },
  };
}
async function playOneCard(room: AegisRoom) {
  const breedingEnded =
    room.state.phase === Phase.Breeding ? send(room, 0, { type: "endPhase" }) : ({ ok: true } as const);
  expect(breedingEnded).toEqual({ ok: true });
  await idle();
  const card = room.state.players[0]!.hand.find((entry) => entry.cardId === "BT1-009")!;
  expect(send(room, 0, { type: "playCard", instanceId: card.instanceId })).toEqual({ ok: true });
  await idle();
}
async function leave(room: AegisRoom, client: Client) {
  room.clients.splice(room.clients.indexOf(client), 1);
  await room.onLeave(client, CloseCode.CONSENTED);
  await idle();
}
afterEach(() => {
  for (const room of rooms.splice(0)) {
    room.state.gameOver = true;
    engine(room).decisions.cancel();
    engine(room).mainPhase.abort();
    engine(room).breeding.abort();
    for (const bot of bots(room)) bot?.dispose();
    room.onDispose();
    room.clock.stop();
  }
});

describe("continuing against a bot after the opponent leaves", () => {
  it("records the departure as a win, then resumes the same board as unrated practice against a bot", async () => {
    const { room, clients, recordedResults, receive } = await start();
    await playOneCard(room);
    const board = room.state.players.map((player) => player.battleArea.map((permanent) => permanent.permanentId));
    const memory = room.state.memory;

    await leave(room, clients[1]!);

    expect(room.state.gameOver).toBe(true);
    expect(room.state.winnerSeat).toBe(0);
    expect(recordedResults).toHaveBeenCalledTimes(1);
    expect(room.state.continueVsBotSeat).toBe(0);

    await receive(clients[0]!, CONTINUE_VS_BOT_CHANNEL);

    expect(room.state.gameOver).toBe(false);
    expect(room.state.practiceContinuation).toBe(true);
    expect(room.state.continueVsBotSeat).toBe(-1);
    expect(room.state.memory).toBe(memory);
    expect(room.state.players.map((player) => player.battleArea.map((permanent) => permanent.permanentId))).toEqual(
      board,
    );
    expect(room.state.players[1]!.connected).toBe(true);
    expect(bots(room)[1]).toBeDefined();

    expect(send(room, 0, { type: "surrender" })).toEqual({ ok: true });
    await idle();
    expect(room.state.gameOver).toBe(true);
    expect(recordedResults).toHaveBeenCalledTimes(1);
    expect(room.state.continueVsBotSeat).toBe(-1);
  });

  it("stops resending the finished match's end to a reconnecting player once the bot takes over", async () => {
    const { room, clients, receive } = await start();
    await playOneCard(room);
    await leave(room, clients[1]!);
    await receive(clients[0]!, CONTINUE_VS_BOT_CHANNEL);
    expect(room.state.gameOver).toBe(false);
    const sent = vi.mocked(clients[0]!.send);
    sent.mockClear();

    Reflect.get(room, "resendOpenPrompts").call(room, clients[0], 0);

    const resentKinds = sent.mock.calls.map(([, message]) => (message as { kind?: string } | undefined)?.kind);
    expect(resentKinds).not.toContain("gameOver");
    expect(resentKinds).not.toContain("finalReveal");
  });

  it("resumes against a bot after the shorter page exit grace period expires", async () => {
    const { room, clients, receive } = await start();
    await playOneCard(room);
    const departed = clients[1]!;
    Reflect.set(room, "holdSeatForReconnect", vi.fn().mockRejectedValue(new Error("grace expired")));
    room.clients.splice(room.clients.indexOf(departed), 1);
    await room.onLeave(departed, PAGE_EXIT_CLOSE_CODE);
    await idle();

    expect(room.state.players[1]!.reconnectGraceSeconds).toBe(PAGE_EXIT_GRACE_SECONDS);
    expect(room.state.continueVsBotSeat).toBe(0);
    await receive(clients[0]!, CONTINUE_VS_BOT_CHANNEL);

    expect(room.state.gameOver).toBe(false);
    expect(room.state.practiceContinuation).toBe(true);
    expect(room.state.players[1]!.connected).toBe(true);
    expect(bots(room)[1]).toBeDefined();
  });

  it("waits until a player who surrendered has left before offering the bot", async () => {
    const { room, clients, receive } = await start();
    await playOneCard(room);

    expect(send(room, 1, { type: "surrender" })).toEqual({ ok: true });
    await idle();
    expect(room.state.gameOver).toBe(true);
    expect(room.state.continueVsBotSeat).toBe(-1);
    await receive(clients[0]!, CONTINUE_VS_BOT_CHANNEL);
    expect(room.state.gameOver).toBe(true);

    await leave(room, clients[1]!);
    expect(room.state.continueVsBotSeat).toBe(0);
  });

  it("resumes after surrender with room inactivity counters at the checkpoint", async () => {
    const { room, clients, receive } = await start();
    await playOneCard(room);
    room.state.inactivitySeat = 0;
    room.state.inactivityRemainingSeconds = 25;
    expect(send(room, 1, { type: "surrender" })).toEqual({ ok: true });
    await idle();
    await leave(room, clients[1]!);
    await receive(clients[0]!, CONTINUE_VS_BOT_CHANNEL);
    expect(room.state.gameOver).toBe(false);
    expect(room.state.practiceContinuation).toBe(true);
    expect(bots(room)[1]).toBeDefined();
  });

  it("lets the player keep acting past the match clock's starting time", async () => {
    const { room, clients, receive } = await start({ private: true, matchTimer: true, timerStartSeconds: 60 });
    await playOneCard(room);
    await leave(room, clients[1]!);
    await receive(clients[0]!, CONTINUE_VS_BOT_CHANNEL);
    expect(room.state.gameOver).toBe(false);
    const resumedAt = performance.now();
    const now = vi.spyOn(performance, "now");
    try {
      Reflect.get(room, "syncMatchClock").call(room);
      now.mockReturnValue(resumedAt + 3_600_000);
      expect(send(room, 0, { type: "endPhase" })).toEqual({ ok: true });
    } finally {
      now.mockRestore();
    }
    expect(room.state.matchTimer).toBe(false);
  });

  it("keeps the finished match's timer setting when the board cannot be resumed", async () => {
    const { room, clients, receive } = await start({ private: true, matchTimer: true, timerStartSeconds: 60 });
    await playOneCard(room);
    await leave(room, clients[1]!);
    vi.spyOn(Reflect.get(room, "rollbackHistory"), "rebuild").mockRejectedValueOnce(new Error("divergent board"));

    await receive(clients[0]!, CONTINUE_VS_BOT_CHANNEL);

    expect(room.state.gameOver).toBe(true);
    expect(room.state.continueVsBotSeat).toBe(0);
    expect(room.state.matchTimer).toBe(true);
  });

  it("ignores the request from the player who left", async () => {
    const { room, clients, receive } = await start();
    await playOneCard(room);
    expect(send(room, 0, { type: "surrender" })).toEqual({ ok: true });
    await idle();
    await leave(room, clients[0]!);
    expect(room.state.continueVsBotSeat).toBe(1);

    await receive(clients[0]!, CONTINUE_VS_BOT_CHANNEL);
    expect(room.state.gameOver).toBe(true);
  });
});
