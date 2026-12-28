import { gunzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Client } from "colyseus";
import { BotDifficulty } from "@aegis/shared/bot/BotDifficulty";
import { GameMode } from "@aegis/shared/manual/GameMode";
import { ROOM_TYPE_CUSTOM, ROOM_TYPE_CUSTOM_BOT, ROOM_TYPE_CUSTOM_PRIVATE } from "@aegis/shared/protocol/messages";
import { PAGE_EXIT_CLOSE_CODE } from "@aegis/shared/protocol/pageExitCloseCode";
import { REPLAY_CHANNEL, type MatchReplay, type ReplayDownloadMessage } from "@aegis/shared/replays";
import { RematchMode } from "@aegis/shared/protocol/RematchMode";
import { RollbackKind } from "@aegis/shared/protocol/RollbackKind";
import { decodeReplayFrames } from "@aegis/shared/replays/decodeReplayFrames";
import { Phase } from "@aegis/shared/schema/enums";
import type { CustomCardsUser } from "#api/customCards/customCardsServer.fixture";
import { addLogSink } from "#api/logger";
import { exportPlayerReplay } from "#api/replays/inputs/export";
import { extractReplay } from "#api/replays/inputs/extract";
import { runReplay } from "#api/replays/inputs/run";
import type { AegisRoom } from "#api/rooms/AegisRoom";
import {
  getRoomEngine,
  sendIntent,
  startCustomRooms,
  type CustomRoomsServer,
  type RoomPlayer,
} from "#api/rooms/customMatch/customRooms.fixture";

let rooms: CustomRoomsServer;
let author: CustomCardsUser;
let other: CustomCardsUser;

const seedWithCustomOpeningHands = 10;
const runaway = [
  { trigger: "OnPlay", actions: [{ kind: "ActivateMain" }] },
  { trigger: "Main", actions: [{ kind: "ActivateMain" }] },
];

beforeEach(async () => {
  vi.stubEnv("AEGIS_CUSTOM_CARDS", "everyone");
  rooms = await startCustomRooms();
  author = await rooms.cards.createUser("Author");
  other = await rooms.cards.createUser("Other");
});

afterEach(async () => {
  await rooms.close();
  vi.unstubAllEnvs();
});

type Table = { roomType?: string; effects?: unknown[]; options?: Record<string, unknown> };

async function openTable({ roomType = ROOM_TYPE_CUSTOM_PRIVATE, effects, options }: Table = {}) {
  const set = await rooms.createSet({ user: author, effects });
  const joinOptions = { customBuild: set.customBuild, deck: set.deck, seed: seedWithCustomOpeningHands, ...options };
  const host = await rooms.join({ roomType, user: author, options: joinOptions });
  const isPrivate = roomType === ROOM_TYPE_CUSTOM_PRIVATE;
  const guest = await rooms.join({
    roomType: isPrivate ? host.roomId : roomType,
    method: isPrivate ? "joinById" : "joinOrCreate",
    user: other,
    options: { ...joinOptions, roomCode: host.room.state.roomCode },
  });
  const sent = [host, guest].map((player) => vi.spyOn(getClient(player), "send"));
  const players = [host, guest] as const;
  for (const player of players) {
    sendIntent(player, { type: "ready" });
  }
  return { set, room: host.room, players, sent };
}

function getClient({ room, sessionId }: RoomPlayer): Client {
  return room.clients.find((client) => client.sessionId === sessionId)!;
}

async function chooseFirstPlayer(room: AegisRoom, players: readonly RoomPlayer[]): Promise<void> {
  const { decisionId, seat } = await vi.waitFor(() => {
    expect(room.state.pendingDecision?.kind).toBe("chooseOption");
    return room.state.pendingDecision!;
  });
  const response = { kind: "chooseOption", optionIndex: 0 } as const;
  sendIntent(players[seat]!, { type: "respondDecision", decisionId, response });
}

async function keepOpeningHands(room: AegisRoom, players: readonly RoomPlayer[]): Promise<void> {
  for (let answered = 0; answered < 2; answered += 1) {
    const decision = await vi.waitFor(() => {
      expect(room.state.pendingDecision?.kind).toBe("mulligan");
      return room.state.pendingDecision!;
    });
    sendIntent(players[decision.seat]!, { type: "mulligan", keep: true });
    await vi.waitFor(() => expect(room.state.pendingDecision?.decisionId).not.toBe(decision.decisionId));
  }
}

async function reachMainPhase(room: AegisRoom, players: readonly RoomPlayer[]): Promise<RoomPlayer> {
  await keepOpeningHands(room, players);
  await vi.waitFor(() => expect(room.state.phase).toBe(Phase.Breeding));
  const active = players[room.state.turnSeat]!;
  sendIntent(active, { type: "endPhase" });
  await vi.waitFor(() => expect(room.state.phase).toBe(Phase.Main));
  return active;
}

function playCustomCard({ room, active, cardId }: { room: AegisRoom; active: RoomPlayer; cardId: string }): void {
  const card = room.state.players[room.state.turnSeat]!.hand.find((entry) => entry.cardId === cardId);
  sendIntent(active, { type: "playCard", instanceId: card!.instanceId });
}

function countRows(table: string) {
  return rooms.cards.accounts.pool
    .query<{ total: string }>(`SELECT count(*) AS total FROM ${table}`)
    .then(({ rows }) => Number(rows[0]!.total));
}

function readReplay(sent: { mock: { calls: unknown[][] } }): MatchReplay | undefined {
  const message = sent.mock.calls.find(([channel]) => channel === REPLAY_CHANNEL)?.[1] as
    | ReplayDownloadMessage
    | undefined;
  if (message?.kind !== "ready") {
    return undefined;
  }
  const replay = JSON.parse(gunzipSync(Buffer.from(message.data, "base64")).toString()) as MatchReplay;
  return { ...replay, frames: decodeReplayFrames(replay.frames) };
}

describe("custom room matches", () => {
  it("records a custom replay and no result, statistic or cooldown for a queue match", async () => {
    const { set, room, players, sent } = await openTable({ roomType: ROOM_TYPE_CUSTOM });
    await reachMainPhase(room, players);
    sendIntent(players[1], { type: "surrender" });
    const replay = await vi.waitFor(() => {
      const downloaded = readReplay(sent[0]!);
      expect(downloaded).toBeDefined();
      return downloaded!;
    });
    expect(replay.mode).toBe("custom");
    expect(replay.frames.at(-1)!.state).toMatchObject({ customBuild: set.customBuild, gameOver: true });
    for (const table of ["match_records", "account_recent_matches", "match_deck_snapshots", "match_abandon_records"]) {
      expect({ table, rows: await countRows(table) }).toEqual({ table, rows: 0 });
    }
    const { rows } = await rooms.cards.accounts.pool.query("SELECT last_played_at FROM custom_sets WHERE id=$1", [
      set.setId,
    ]);
    expect(rows[0].last_played_at).not.toBeNull();
  });

  it("gives no cooldown to a player who leaves a custom queue match", async () => {
    const { room, players } = await openTable({ roomType: ROOM_TYPE_CUSTOM });
    await reachMainPhase(room, players);
    const abandon = vi.spyOn(rooms.cards.accounts, "recordMatchAbandon");
    vi.spyOn(room, "allowReconnection").mockImplementation(
      () => Object.assign(Promise.reject(new Error("gone")), { reject: () => {}, resolve: () => {} }) as never,
    );
    await room.onLeave(getClient(players[1]), PAGE_EXIT_CLOSE_CODE);
    expect(room.state.gameOver).toBe(true);
    expect(abandon).not.toHaveBeenCalled();
  });

  it("ends a runaway script as a draw and keeps the reason in the state", async () => {
    const { set, room, players } = await openTable({ effects: runaway });
    const active = await reachMainPhase(room, players);
    playCustomCard({ room, active, cardId: set.cardId });
    await vi.waitFor(() => expect(room.state.gameOver).toBe(true));
    expect(room.state).toMatchObject({
      winnerSeat: -1,
      customFailureReason: "recursion_depth",
      customFailureCardId: set.cardId,
    });
  });

  it("lets a spectator join a custom match with its code", async () => {
    const { room, players } = await openTable();
    await reachMainPhase(room, players);
    const response = await vi.waitFor(async () => {
      const joined = await rooms.post("/spectate/join", { roomCode: room.state.spectatorCode });
      expect(joined.status).toBe(200);
      return joined;
    });
    await rooms.connect((await response.json()) as never);
    expect(room.clients).toHaveLength(3);
  });

  it("opens the rematch with the same build", async () => {
    const { set, room, players } = await openTable();
    await reachMainPhase(room, players);
    sendIntent(players[1], { type: "surrender" });
    const series = (player: RoomPlayer, payload: object) => {
      const handlers = Reflect.get(room, "onMessageEvents") as {
        events: Record<string, ((...args: unknown[]) => void)[]>;
      };
      handlers.events["*"]!.forEach((handle) => handle(getClient(player), "series", payload));
    };
    series(players[0], { action: "offerRematch", mode: RematchMode.FINISH_SERIES.value });
    series(players[1], { action: "answerRematch", accept: true });
    await vi.waitFor(() => expect(room.state.series.phase).toBe("choosing"));
    series(players[room.state.series.chooserSeat]!, { action: "chooseTurnOrder", goFirst: true });
    const nextRoomId = await vi.waitFor(() => {
      expect(room.state.series.nextRoomId).not.toBe("");
      return room.state.series.nextRoomId;
    });
    const next = await rooms.connect(
      await rooms.reserve({
        roomType: nextRoomId,
        method: "joinById",
        options: { seriesToken: Reflect.get(room, "casualSeries").record.seats[0].token },
      }),
    );
    expect(next.room.state.customBuild).toBe(set.customBuild);
    await room.disconnect();
    expect(getRoomEngine(next.room).customMatch?.build).toEqual({ setId: set.setId, build: set.build });
  });

  it("undoes a custom card and keeps the safety limits on the rebuilt match", async () => {
    const { set, room, players } = await openTable({ options: { allowRollback: true } });
    const active = await reachMainPhase(room, players);
    const handSize = room.state.players[room.state.turnSeat]!.hand.length;
    playCustomCard({ room, active, cardId: set.cardId });
    await vi.waitFor(() => expect(room.state.canUndoAction).toBe(true));
    const engine = getRoomEngine(room);
    const rollback = (player: RoomPlayer, message: object) =>
      Reflect.get(room, "handleRollback").call(room, getClient(player), {
        ...message,
        revision: room.state.rollbackRevision,
      });
    await rollback(active, { type: "request", kind: RollbackKind.ACTION.value });
    await rollback(
      players.find((player) => player !== active)!,
      {
        type: "respond",
        accept: true,
        requestId: room.state.rollbackRequestId,
      },
    );
    expect(room.state.rollbackRevision).toBe(1);
    expect(getRoomEngine(room)).not.toBe(engine);
    expect(room.state.customBuild).toBe(set.customBuild);
    expect(room.state.players[room.state.turnSeat]!.hand).toHaveLength(handSize);
    getRoomEngine(room).customMatch!.fail(new Error("broken"));
    expect(room.state).toMatchObject({ gameOver: true, customFailureReason: "unexpected_error" });
  });

  it("replays a recorded custom match from its log", async () => {
    const lines: string[] = [];
    const removeSink = addLogSink((line) => lines.push(line));
    const { set, room, players } = await openTable();
    const active = await reachMainPhase(room, players);
    playCustomCard({ room, active, cardId: set.cardId });
    await vi.waitFor(() =>
      expect(room.state.players.some(({ battleArea }) => battleArea[0]?.topCard?.cardId === set.cardId)).toBe(true),
    );
    removeSink();
    const record = extractReplay(lines, room.state.matchLogId);
    expect(record.rules.customBuild).toBe(set.customBuild);
    const replay = await runReplay(record, { stopOnDivergence: true });
    expect(replay.divergences).toEqual([]);
    expect(replay.state.customBuild).toBe(set.customBuild);
    const { file } = await exportPlayerReplay(record);
    expect(JSON.parse(gunzipSync(file).toString())).toMatchObject({ mode: "custom" });
  });

  it.each([
    [BotDifficulty.BEGINNER.value, BotDifficulty.BEGINNER.value],
    [BotDifficulty.CASUAL.value, BotDifficulty.CASUAL.value],
    [BotDifficulty.EXPERT.value, BotDifficulty.STANDARD.value],
    [BotDifficulty.MASTER.value, BotDifficulty.STANDARD.value],
  ])("plays the supplied bot deck at a requested level of %s as %s", async (requested, played) => {
    const set = await rooms.createSet({ user: author });
    const { customBuild, deck } = set;
    const { room } = await rooms.join({
      roomType: ROOM_TYPE_CUSTOM_BOT,
      user: author,
      options: { customBuild, deck, botDeck: deck },
    });
    expect(room.addBot({ botDifficulty: requested })).toBe(true);
    expect(Reflect.get(room, "botLevelSettings")[1]).toMatchObject({ difficulty: played });
    expect(getRoomEngine(room).stagedDecks[1]!.mainDeck).toEqual(deck.mainDeck);
  });

  it("refuses a bot deck from another build and a bot in the queue", async () => {
    const { customBuild, deck } = await rooms.createSet({ user: author });
    const changed = await rooms.createSet({ user: other });
    const options = { customBuild, deck };
    await expect(
      rooms.join({ roomType: ROOM_TYPE_CUSTOM_BOT, user: author, options: { ...options, botDeck: changed.deck } }),
    ).rejects.toThrow("onAuth failed");
    const { room } = await rooms.join({ roomType: ROOM_TYPE_CUSTOM, user: author, options });
    expect(room.addBot()).toBe(false);
  });

  it("records a manual custom table as custom", async () => {
    const { room, players, sent } = await openTable({ effects: [], options: { gameMode: GameMode.MANUAL.value } });
    await chooseFirstPlayer(room, players);
    await keepOpeningHands(room, players);
    sendIntent(players[1], { type: "surrender" });
    await vi.waitFor(() => expect(readReplay(sent[0]!)?.mode).toBe("custom"));
    expect(await countRows("account_recent_matches")).toBe(0);
  });
});
