import { CloseCode, LocalPresence, type Client } from "colyseus";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Seat } from "@aegis/shared";
import type { Intent } from "@aegis/shared/protocol/intents";
import { SERIES_CHANNEL } from "@aegis/shared/protocol/series";
import { RankedQueueStatus } from "@aegis/shared/ranked/RankedQueueStatus";
import { AccountStore } from "#api/accounts/AccountStore";
import { createMemoryPool } from "#api/db/memoryPool.fixture";
import { RED_DECK } from "#api/engine/testDecks";
import { AccountRoomClaim } from "#api/ranked/AccountRoomClaim";
import { claimAccountRoom } from "#api/ranked/claimAccountRoom";
import { RankedStore } from "#api/ranked/RankedStore";
import { AegisRoom, type AegisJoinOptions } from "#api/rooms/AegisRoom";
import { createSeriesDirectory, seriesDirectory, setSeriesDirectory } from "#api/rooms/series/SeriesDirectory";

const createNextRoom = vi.hoisted(() =>
  vi.fn<(roomName: string, options: Record<string, unknown>) => Promise<{ roomId: string }>>(),
);
vi.mock("colyseus", async (importOriginal) => {
  const colyseus = await importOriginal<typeof import("colyseus")>();
  return { ...colyseus, matchMaker: { ...colyseus.matchMaker, createRoom: createNextRoom } };
});

type GameOverReason = "security" | "timeout";
type RoomInternals = {
  handleIntent(client: Client, intent: Intent): void;
  withBatch(run: () => void): void;
  engine: {
    win: { declareWinner(seat: Seat, reason: GameOverReason): void; declareDraw(reason: GameOverReason): void };
    expireMatchTimer(seat: Seat): void;
  };
  casualSeries: { handleMessage(seat: Seat, payload: unknown, gameStarted: boolean): void };
};
type RoomPublisher = { publishRoomRules(): Promise<void> };
type Game = { room: AegisRoom; clients: [Client, Client] };

let accounts: AccountStore;
let queue: RankedStore;
let players: { id: string }[];
let pairId: string;
const rooms: AegisRoom[] = [];

class RankedSeriesTestRoom extends AegisRoom {
  protected override accounts(): AccountStore {
    return accounts;
  }
}

function internalsOf(room: AegisRoom): RoomInternals {
  return room as unknown as RoomInternals;
}

async function openRoom(roomId: string, options: Parameters<AegisRoom["onCreate"]>[0]): Promise<AegisRoom> {
  const room = new RankedSeriesTestRoom();
  (room as unknown as { roomId: string }).roomId = roomId;
  room.roomName = "ranked";
  room.lock = vi.fn<() => Promise<void>>(async () => {});
  room.unlock = vi.fn<() => Promise<void>>(async () => {});
  room.setMatchmaking = vi.fn<AegisRoom["setMatchmaking"]>(async () => {});
  room.setPrivate = vi.fn<AegisRoom["setPrivate"]>(async () => {});
  room.broadcast = vi.fn<() => boolean>(() => true) as AegisRoom["broadcast"];
  rooms.push(room);
  await room.onCreate({ rankedRoom: true, ...options });
  return room;
}

function createClient(id: string): Client {
  return { sessionId: id, send: vi.fn<() => void>(), view: undefined } as unknown as Client;
}

function sendIntent(room: AegisRoom, client: Client, intent: Intent): void {
  internalsOf(room).handleIntent(client, intent);
}

async function startGame({ room, clients }: Game): Promise<void> {
  for (const client of clients) {
    sendIntent(room, client, { type: "ready" });
  }
  await vi.waitFor(() => expect(room.state.rankedDeadlineAt).toBeGreaterThan(0));
}

function keepHands({ room, clients }: Game): void {
  for (const client of clients) {
    sendIntent(room, client, { type: "mulligan", keep: true });
  }
}

async function openFirstGame(): Promise<Game> {
  const decks = await Promise.all(
    players.map((player) => accounts.saveDeck(player.id, { name: "Series deck", ...RED_DECK })),
  );
  const views = [];
  for (const [seat, player] of players.entries()) {
    views.push(
      await queue.joinQueue({
        accountId: player.id,
        deckId: decks[seat]!.id,
        format: "BT10",
        slot: "legacy",
        bestOf: 3,
      }),
    );
  }
  views[0] = await queue.pollQueue(players[0]!.id);
  pairId = views[1]!.pairId!;
  const room = await openRoom("series-room-1", { rankedPairId: pairId, seed: 1, format: "BT10", bestOf: 3 });
  const clients: [Client, Client] = [createClient("first-1"), createClient("second-1")];
  for (const [seat, client] of clients.entries()) {
    const options: AegisJoinOptions = {
      displayName: "Client cannot choose identity",
      ranked: true,
      rankedPairId: pairId,
      rankedToken: views[seat]!.token,
      authTicket: await accounts.createRoomTicket(players[seat]!.id),
      format: "BT10",
      deck: { mainDeck: [], eggDeck: [] },
    };
    expect(await room.onAuth(client, options)).toBe(true);
    room.clients.push(client);
    room.onJoin(client, options);
  }
  const game = { room, clients };
  await startGame(game);
  return game;
}

function winGame({ room }: Game, winnerSeat: Seat): void {
  internalsOf(room).withBatch(() => internalsOf(room).engine.win.declareWinner(winnerSeat, "security"));
}

function readSeatToken(client: Client): string {
  const calls = vi.mocked(client.send).mock.calls as unknown as [string, { kind?: string; seatToken?: string }][];
  const message = calls.findLast(([channel, payload]) => channel === SERIES_CHANNEL && payload.kind === "seat");
  return message![1].seatToken!;
}

async function openNextRoom(previous: Game): Promise<AegisRoom> {
  const chooser = previous.room.state.series.chooserSeat as Seat;
  internalsOf(previous.room).casualSeries.handleMessage(chooser, { action: "chooseTurnOrder", goFirst: true }, true);
  await vi.waitFor(() => expect(previous.room.state.series.nextRoomId).not.toBe(""));
  return rooms.find((room) => room.roomId === previous.room.state.series.nextRoomId)!;
}

function createSeriesJoin(previous: Game, seat: Seat): AegisJoinOptions {
  return {
    displayName: "ignored",
    deck: { mainDeck: [], eggDeck: [] },
    seriesToken: readSeatToken(previous.clients[seat]),
  };
}

async function joinNextRoom(previous: Game, room: AegisRoom, seat: Seat): Promise<Client> {
  const client = createClient(`${seat === 0 ? "first" : "second"}-${room.roomId}`);
  const options = createSeriesJoin(previous, seat);
  expect(await room.onAuth(client, options)).toBe(true);
  room.clients.push(client);
  room.onJoin(client, options);
  return client;
}

async function continueSeries(previous: Game): Promise<Game> {
  const room = await openNextRoom(previous);
  for (const client of previous.clients) {
    await leave(previous.room, client);
  }
  const game: Game = { room, clients: [await joinNextRoom(previous, room, 0), await joinNextRoom(previous, room, 1)] };
  await startGame(game);
  return game;
}

function advanceClock(room: AegisRoom, milliseconds: number): void {
  const clock = room.clock as unknown as { now: () => number; currentTime: number; tick(): void };
  const target = clock.currentTime + milliseconds;
  const realNow = clock.now;
  const now = vi.spyOn(Date, "now").mockReturnValue(target);
  clock.now = () => target;
  clock.tick();
  clock.now = realNow;
  now.mockRestore();
}

async function leave(room: AegisRoom, client: Client): Promise<void> {
  room.clients.splice(room.clients.indexOf(client), 1);
  await room.onLeave(client, CloseCode.CONSENTED);
}

async function drop(room: AegisRoom, client: Client): Promise<void> {
  room.clients.splice(room.clients.indexOf(client), 1);
  await room.onLeave(client, CloseCode.ABNORMAL_CLOSURE);
}

function expireReconnection(room: AegisRoom): void {
  room.allowReconnection = vi.fn<() => Promise<Client>>(async () => {
    throw new Error("reconnect grace elapsed");
  }) as unknown as AegisRoom["allowReconnection"];
}

async function readMatchLogs() {
  return (
    await accounts.pool.query<{ match_log_id: string; match_log_ids: string[] | null }>(
      "SELECT match_log_id,match_log_ids FROM ranked_pairs WHERE id=$1",
      [pairId],
    )
  ).rows[0]!;
}

async function readRatedState() {
  const pair = (
    await accounts.pool.query<{ status: string; room_id: string }>(
      "SELECT status,room_id FROM ranked_pairs WHERE id=$1",
      [pairId],
    )
  ).rows[0]!;
  const records = (
    await accounts.pool.query<{ room_id: string; winner_account_id: string | null }>(
      "SELECT room_id,winner_account_id FROM match_records",
    )
  ).rows;
  const standings = await Promise.all(
    players.map(
      async (player) =>
        (
          await accounts.pool.query<{ rating: number; wins: number; losses: number; draws: number }>(
            "SELECT rating,wins,losses,draws FROM ranked_standings WHERE account_id=$1",
            [player.id],
          )
        ).rows[0]!,
    ),
  );
  return { pair, records, standings };
}

async function expectNoRatingChangeYet(): Promise<void> {
  const { pair, records, standings } = await readRatedState();
  expect(pair.status).toBe(RankedQueueStatus.PLAYING.value);
  expect(records).toEqual([]);
  expect(standings).toEqual([
    { rating: 1000, wins: 0, losses: 0, draws: 0 },
    { rating: 1000, wins: 0, losses: 0, draws: 0 },
  ]);
}

async function expectOneRatedSeries(winnerSeat: Seat, roomId: string): Promise<void> {
  await vi.waitFor(async () => {
    expect((await readRatedState()).pair.status).toBe(RankedQueueStatus.FINISHED.value);
  });
  const { records, standings } = await readRatedState();
  expect(records).toEqual([{ room_id: roomId, winner_account_id: players[winnerSeat]!.id }]);
  expect(standings[winnerSeat]).toEqual({ rating: 1016, wins: 1, losses: 0, draws: 0 });
  expect(standings[1 - winnerSeat]).toEqual({ rating: 984, wins: 0, losses: 1, draws: 0 });
  expect((await accounts.pool.query("SELECT 1 FROM ranked_queue")).rowCount).toBe(0);
  for (const player of players) {
    expect(await claimAccountRoom({ accounts, accountId: player.id, roomId: "next-casual-room" })).toBe(
      AccountRoomClaim.CLAIMED.value,
    );
  }
}

async function expectVoidedSeries(): Promise<void> {
  await vi.waitFor(async () => {
    expect((await readRatedState()).pair.status).toBe(RankedQueueStatus.VOID.value);
  });
  expect((await readRatedState()).records).toEqual([]);
  expect((await accounts.pool.query("SELECT 1 FROM ranked_ratings")).rowCount).toBe(0);
  expect((await accounts.pool.query("SELECT 1 FROM ranked_queue")).rowCount).toBe(0);
}

beforeEach(async () => {
  vi.stubEnv("AEGIS_RANKED_ENABLED", "true");
  setSeriesDirectory(createSeriesDirectory(new LocalPresence()));
  accounts = new AccountStore(createMemoryPool());
  queue = new RankedStore(accounts, async () => "series-room-1");
  players = await Promise.all(
    ["Series Alice", "Series Bob"].map((name) => accounts.accountForIdentity("discord", name, name)),
  );
  createNextRoom.mockImplementation(async (_roomName, options) => {
    const room = await openRoom(`series-room-${rooms.length + 1}`, options);
    return { roomId: room.roomId };
  });
});

afterEach(async () => {
  for (const room of rooms.splice(0)) {
    room.onDispose();
    room.clock.stop();
  }
  await accounts.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("ranked best-of-three result", () => {
  it("rates the series once after the deciding third game", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    expect(first.room.state.series.phase).toBe("choosing");
    await expectNoRatingChangeYet();

    const second = await continueSeries(first);
    expect((await readRatedState()).pair.room_id).toBe(second.room.roomId);
    expect(second.room.state.rankedRemainingSeconds).toBe(48 * 60);
    winGame(second, 1);
    await expectNoRatingChangeYet();

    const third = await continueSeries(second);
    winGame(third, 0);

    expect(third.room.state.series).toMatchObject({ phase: "over", winnerSeat: 0, endReason: "won" });
    await expectOneRatedSeries(0, third.room.roomId);
    expect(await readMatchLogs()).toEqual({
      match_log_id: third.room.state.matchLogId,
      match_log_ids: [first, second, third].map(({ room }) => room.state.matchLogId),
    });
  });

  it("rates the series once when a player wins the first two games", async () => {
    const first = await openFirstGame();
    winGame(first, 1);
    const second = await continueSeries(first);
    winGame(second, 1);

    await expectOneRatedSeries(1, second.room.roomId);
  });

  it("keeps the series going without a rating change after a drawn game", async () => {
    const first = await openFirstGame();
    internalsOf(first.room).withBatch(() => internalsOf(first.room).engine.win.declareDraw("timeout"));

    expect(first.room.state.series.phase).toBe("choosing");
    await expectNoRatingChangeYet();
  });

  it("keeps the series going when a player surrenders a game", async () => {
    const first = await openFirstGame();
    keepHands(first);
    sendIntent(first.room, first.clients[1], { type: "surrender" });

    expect(first.room.state.series).toMatchObject({ phase: "choosing", wins0: 1, wins1: 0 });
    await expectNoRatingChangeYet();
  });

  it("keeps the series going when a player's clock runs out", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const second = await continueSeries(first);
    keepHands(second);
    internalsOf(second.room).withBatch(() => internalsOf(second.room).engine.expireMatchTimer(0));

    expect(second.room.state.series).toMatchObject({ phase: "choosing", wins0: 1, wins1: 1 });
    await expectNoRatingChangeYet();
  });

  it("gives the series to the opponent when a player leaves during a later game without acting", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const second = await continueSeries(first);

    await leave(second.room, second.clients[0]);

    await expectOneRatedSeries(1, second.room.roomId);
  });

  it("gives the series to the opponent when a disconnected player does not return in time", async () => {
    const first = await openFirstGame();
    keepHands(first);
    const expired = Promise.reject(new Error("reconnect grace elapsed"));
    expired.catch(() => undefined);
    first.room.allowReconnection = vi.fn<() => Promise<Client>>(
      () => expired,
    ) as unknown as AegisRoom["allowReconnection"];
    (first.clients[1] as unknown as { reconnectionToken: string }).reconnectionToken = "dropped-seat";

    first.room.clients.splice(first.room.clients.indexOf(first.clients[1]), 1);
    await first.room.onLeave(first.clients[1], CloseCode.ABNORMAL_CLOSURE);

    await expectOneRatedSeries(0, first.room.roomId);
  });

  it("gives the series to the opponent when a player leaves between games", async () => {
    const first = await openFirstGame();
    winGame(first, 1);

    await leave(first.room, first.clients[1]);

    expect(first.room.state.series).toMatchObject({ phase: "over", winnerSeat: 0, endReason: "forfeit" });
    await expectOneRatedSeries(0, first.room.roomId);
  });

  it("gives the series to the player who arrives when the opponent misses the next game", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const room = await openNextRoom(first);
    await joinNextRoom(first, room, 1);

    advanceClock(room, 61_000);

    expect(room.state.series).toMatchObject({ phase: "over", winnerSeat: 1, endReason: "forfeit" });
    await expectOneRatedSeries(1, room.roomId);
    expect((await readMatchLogs()).match_log_ids).toEqual([first.room.state.matchLogId]);
  });

  it("refuses the player who missed the next game once the series is decided", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const room = await openNextRoom(first);
    const admitted = createClient("admitted-before-deadline");
    const admittedOptions = createSeriesJoin(first, 0);
    expect(await room.onAuth(admitted, admittedOptions)).toBe(true);
    await joinNextRoom(first, room, 1);
    advanceClock(room, 61_000);
    const heartbeat = vi.spyOn(RankedStore.prototype, "heartbeat");

    expect(await room.onAuth(createClient("late"), createSeriesJoin(first, 0))).toBe(false);
    expect(() => room.onJoin(admitted, admittedOptions)).toThrow("Series seat denied");
    advanceClock(room, 60_000);

    expect(heartbeat).not.toHaveBeenCalled();
    expect(room.state.players[0]?.sessionId ?? "").toBe("");
    await expectOneRatedSeries(1, room.roomId);
  });

  it("rates a series without a match log list when an earlier game's log is unknown", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const openRecordedRoom = createNextRoom.getMockImplementation()!;
    createNextRoom.mockImplementationOnce(async (roomName, options) => {
      const { matchLogIds: _unknown, ...record } = (await seriesDirectory().load(options.seriesId as string))!;
      await seriesDirectory().save(record);
      return openRecordedRoom(roomName, options);
    });
    const second = await continueSeries(first);
    winGame(second, 0);

    await expectOneRatedSeries(0, second.room.roomId);
    expect(await readMatchLogs()).toEqual({ match_log_id: second.room.state.matchLogId, match_log_ids: null });
  });

  it("rates the series when its match log list cannot be saved", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const second = await continueSeries(first);
    vi.spyOn(RankedStore.prototype, "saveMatchLogs").mockRejectedValueOnce(new Error("write failed"));
    winGame(second, 0);

    await expectOneRatedSeries(0, second.room.roomId);
  });

  it("lets a player join again when their connection closed before they entered the next game", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const room = await openNextRoom(first);
    const closed = createClient("closed-before-join");
    const closedOptions = createSeriesJoin(first, 0);
    expect(await room.onAuth(closed, closedOptions)).toBe(true);

    const joined = await joinNextRoom(first, room, 0);
    expect(() => room.onJoin(closed, closedOptions)).toThrow("Series seat denied");
    const game: Game = { room, clients: [joined, await joinNextRoom(first, room, 1)] };
    await startGame(game);

    expect(room.state.players[0]!.sessionId).toBe(game.clients[0].sessionId);
    await expectNoRatingChangeYet();
  });

  it("refuses a second connection while the player who joined waits or reconnects", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const room = await openNextRoom(first);
    const early = await joinNextRoom(first, room, 0);
    expect(await room.onAuth(createClient("while-waiting"), createSeriesJoin(first, 0))).toBe(false);

    const reconnection = Promise.withResolvers<Client>();
    room.allowReconnection = vi.fn<() => Promise<Client>>(
      () => reconnection.promise,
    ) as unknown as AegisRoom["allowReconnection"];
    const departure = drop(room, early);
    expect(await room.onAuth(createClient("while-reconnecting"), createSeriesJoin(first, 0))).toBe(false);

    const resumed = createClient(early.sessionId);
    room.clients.push(resumed);
    reconnection.resolve(resumed);
    await departure;
    const opponent = await joinNextRoom(first, room, 1);
    await startGame({ room, clients: [resumed, opponent] });
    expect(room.state.players[0]!.sessionId).toBe(early.sessionId);
  });

  it("lets the first player to arrive resume after a connection drop", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const room = await openNextRoom(first);
    const early = await joinNextRoom(first, room, 0);
    sendIntent(room, early, { type: "ready" });
    const reconnection = Promise.withResolvers<Client>();
    room.allowReconnection = vi.fn<() => Promise<Client>>(
      () => reconnection.promise,
    ) as unknown as AegisRoom["allowReconnection"];

    const departure = drop(room, early);
    const opponent = await joinNextRoom(first, room, 1);
    sendIntent(room, opponent, { type: "ready" });
    expect(room.state.series.phase).not.toBe("over");
    expect(room.state.rankedDeadlineAt).toBe(0);
    const resumed = createClient(early.sessionId);
    room.clients.push(resumed);
    reconnection.resolve(resumed);
    await departure;

    await vi.waitFor(() => expect(room.state.rankedDeadlineAt).toBeGreaterThan(0));
    advanceClock(room, 61_000);
    expect(room.state.series.phase).not.toBe("over");
    winGame({ room, clients: [resumed, opponent] }, 0);
    await expectOneRatedSeries(0, room.roomId);
  });

  it("lets a dropped early player join again before the arrival deadline", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const room = await openNextRoom(first);
    const early = await joinNextRoom(first, room, 0);
    expireReconnection(room);
    await drop(room, early);
    expect(room.state.series.phase).not.toBe("over");

    const game: Game = { room, clients: [await joinNextRoom(first, room, 0), await joinNextRoom(first, room, 1)] };
    await startGame(game);

    await expectNoRatingChangeYet();
  });

  it("gives the series to the opponent when a dropped early player misses the arrival deadline", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const room = await openNextRoom(first);
    const early = await joinNextRoom(first, room, 0);
    expireReconnection(room);
    await drop(room, early);
    await joinNextRoom(first, room, 1);

    advanceClock(room, 61_000);

    await expectOneRatedSeries(1, room.roomId);
  });

  it("gives the series to the opponent when the first player to arrive leaves on purpose", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const room = await openNextRoom(first);

    await leave(room, await joinNextRoom(first, room, 0));

    await expectOneRatedSeries(1, room.roomId);
  });

  it("releases both players when the next game's room cannot be opened", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    vi.spyOn(AegisRoom.prototype as unknown as RoomPublisher, "publishRoomRules").mockRejectedValueOnce(
      new Error("listing unavailable"),
    );

    const chooser = first.room.state.series.chooserSeat as Seat;
    internalsOf(first.room).casualSeries.handleMessage(chooser, { action: "chooseTurnOrder", goFirst: true }, true);

    await expectVoidedSeries();
  });

  it("voids the series without rating anyone when neither player reaches the next game", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const room = await openNextRoom(first);

    advanceClock(room, 61_000);

    expect(room.state.series).toMatchObject({ phase: "over", endReason: "aborted" });
    await expectVoidedSeries();
  });

  it("voids the series without rating anyone when a player leaves the first game before acting", async () => {
    const first = await openFirstGame();

    await leave(first.room, first.clients[1]);

    await expectVoidedSeries();
  });

  it("keeps the pair alive while the players choose the next game's turn order", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const heartbeat = vi.spyOn(RankedStore.prototype, "heartbeat");

    advanceClock(first.room, 60_000);

    expect(heartbeat).toHaveBeenCalledWith(pairId, first.room.roomId, expect.any(Number));
  });

  it("does not rate the same series twice", async () => {
    const first = await openFirstGame();
    winGame(first, 0);
    const second = await continueSeries(first);
    await queue.sweepQueue(Date.now() + 100_000);
    await expectNoRatingChangeYet();
    winGame(second, 0);
    await expectOneRatedSeries(0, second.room.roomId);

    await expect(
      accounts.recordMatch({
        roomId: first.room.roomId,
        mode: "ranked",
        rankedPairId: pairId,
        playerAccountIds: [players[0]!.id, players[1]!.id],
        winnerAccountId: players[1]!.id,
        reason: "security",
      }),
    ).rejects.toThrow("ranked_result_not_playing");
    const { pair, standings } = await readRatedState();
    expect(pair.status).toBe(RankedQueueStatus.FINISHED.value);
    expect(standings).toEqual([
      { rating: 1016, wins: 1, losses: 0, draws: 0 },
      { rating: 984, wins: 0, losses: 1, draws: 0 },
    ]);
  });
});
