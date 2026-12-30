import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CloseCode, type Client } from "colyseus";
import { BotDifficulty } from "@aegis/shared/bot/BotDifficulty";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { GameMode } from "@aegis/shared/manual/GameMode";
import { ROOM_TYPE_CUSTOM, ROOM_TYPE_CUSTOM_BOT, ROOM_TYPE_CUSTOM_PRIVATE } from "@aegis/shared/protocol/messages";
import { PAGE_EXIT_CLOSE_CODE } from "@aegis/shared/protocol/pageExitCloseCode";
import { REPLAY_CHANNEL, type MatchReplay, type ReplayDownloadMessage } from "@aegis/shared/replays";
import { RematchMode } from "@aegis/shared/protocol/RematchMode";
import { RollbackKind } from "@aegis/shared/protocol/RollbackKind";
import { decodeReplayFrames } from "@aegis/shared/replays/decodeReplayFrames";
import { Phase } from "@aegis/shared/schema/enums";
import { CARD_ID_VIEW_TAG } from "@aegis/shared/schema/CardInstance";
import { HAND_VIEW_TAG } from "@aegis/shared/schema/viewTags";
import { buildReportPlayback } from "#api/bugs/buildReportPlayback";
import { FeedbackStore } from "#api/bugs/FeedbackStore";
import { CustomBuildStore } from "#api/customCards/CustomBuildStore";
import type { CustomCardsUser } from "#api/customCards/startCustomCardsServer.fixture";
import { addLogSink } from "#api/logger";
import { exportPlayerReplay } from "#api/replays/inputs/export";
import { extractReplay } from "#api/replays/inputs/extract";
import { runReplay } from "#api/replays/inputs/run";
import { runCommand } from "#api/replays/inputs/tools/commands";
import { roomRegistry, type AegisRoom } from "#api/rooms/AegisRoom";
import {
  drawOnPlay,
  seedWithCustomOpeningHands,
  startCustomRooms,
  type CustomRoomsServer,
  type RoomPlayer,
} from "#api/rooms/customMatch/startCustomRooms.fixture";
import { getRoomEngine } from "#api/rooms/customMatch/getRoomEngine.fixture";
import { openMatchedTable } from "#api/rooms/customMatch/openMatchedTable.fixture";
import { sendIntent } from "#api/rooms/customMatch/sendIntent.fixture";

let rooms: CustomRoomsServer;
let author: CustomCardsUser;
let other: CustomCardsUser;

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
  vi.restoreAllMocks();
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
  const players = [host, guest] as const;
  return { set, room: host.room, players, sent: startTable(players) };
}

function startTable(players: readonly RoomPlayer[]) {
  const sent = players.map((player) => vi.spyOn(getClient(player), "send"));
  for (const player of players) {
    sendIntent({ player: player, intent: { type: "ready" } });
  }
  return sent;
}

function sendSeries(room: AegisRoom, player: RoomPlayer, payload: object): void {
  const handlers = Reflect.get(room, "onMessageEvents") as {
    events: Record<string, ((...args: unknown[]) => void)[]>;
  };
  handlers.events["*"]!.forEach((handle) => handle(getClient(player), "series", payload));
}

function waitForNextRoom(room: AegisRoom): Promise<string> {
  return vi.waitFor(() => {
    expect(room.state.series.nextRoomId).not.toBe("");
    return room.state.series.nextRoomId;
  });
}

async function joinNextGame(room: AegisRoom, seat: number): Promise<RoomPlayer> {
  const roomType = await waitForNextRoom(room);
  const options = { seriesToken: Reflect.get(room, "casualSeries").record.seats[seat].token };
  return rooms.connect(await rooms.reserve({ roomType, method: "joinById", options }));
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
  sendIntent({ player: players[seat]!, intent: { type: "respondDecision", decisionId, response } });
}

async function keepOpeningHands(room: AegisRoom, players: readonly RoomPlayer[]): Promise<void> {
  for (let answered = 0; answered < 2; answered += 1) {
    const decision = await vi.waitFor(() => {
      expect(room.state.pendingDecision?.kind).toBe("mulligan");
      return room.state.pendingDecision!;
    });
    sendIntent({ player: players[decision.seat]!, intent: { type: "mulligan", keep: true } });
    await vi.waitFor(() => expect(room.state.pendingDecision?.decisionId).not.toBe(decision.decisionId));
  }
}

async function reachMainPhase(room: AegisRoom, players: readonly RoomPlayer[]): Promise<RoomPlayer> {
  await keepOpeningHands(room, players);
  await vi.waitFor(() => expect(room.state.phase).toBe(Phase.Breeding));
  const active = players[room.state.turnSeat]!;
  sendIntent({ player: active, intent: { type: "endPhase" } });
  await vi.waitFor(() => expect(room.state.phase).toBe(Phase.Main));
  return active;
}

function playCustomCard({ room, active, cardId }: { room: AegisRoom; active: RoomPlayer; cardId: string }): void {
  const card = room.state.players[room.state.turnSeat]!.hand.find((entry) => entry.cardId === cardId);
  sendIntent({ player: active, intent: { type: "playCard", instanceId: card!.instanceId } });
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
    sendIntent({ player: players[1], intent: { type: "surrender" } });
    const replay = await vi.waitFor(() => {
      const downloaded = readReplay(sent[0]!);
      expect(downloaded).toBeDefined();
      return downloaded!;
    });
    expect(replay.mode).toBe("custom");
    expect(replay.frames.at(-1)!.state).toMatchObject({ customBuild: set.customBuild, gameOver: true });
    const indexed = await rooms.cards.accounts.pool.query(
      "SELECT viewer_seat FROM account_replays WHERE account_id=$1 AND match_id=$2",
      [author.id, replay.id],
    );
    expect(indexed.rows).toEqual([{ viewer_seat: replay.viewerSeat }]);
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

  it("never shows hands to spectators, even when a request asks for it", async () => {
    const { room, players } = await openTable({ options: { spectatorsSeeHands: true } });
    await reachMainPhase(room, players);
    const response = await vi.waitFor(async () => {
      const joined = await rooms.post("/spectate/join", { roomCode: room.state.spectatorCode });
      expect(joined.status).toBe(200);
      return joined;
    });
    const spectator = await rooms.connect((await response.json()) as never);
    expect(room.state.spectatorsSeeHands).toBe(false);
    const view = getClient(spectator).view!;
    for (const player of room.state.players) {
      expect(player.hand.length).toBeGreaterThan(0);
      expect(view.hasTag(player, HAND_VIEW_TAG)).toBe(false);
      expect(player.hand.some((card) => view.hasTag(card, CARD_ID_VIEW_TAG))).toBe(false);
    }
  });

  it("waits for the played date of its sets before the room is gone", async () => {
    const written = Promise.withResolvers<void>();
    vi.spyOn(CustomBuildStore.prototype, "markPlayed").mockReturnValue(written.promise);
    const { room, players } = await openTable({ roomType: ROOM_TYPE_CUSTOM });
    await reachMainPhase(room, players);
    let isGone = false;
    const gone = room.disconnect().then(() => {
      isGone = true;
    });
    await vi.waitFor(() => expect(roomRegistry.get(room.roomId)).toBeUndefined());
    await new Promise((resolve) => setImmediate(resolve));
    expect(isGone).toBe(false);
    written.resolve();
    await gone;
    expect(isGone).toBe(true);
  });

  it("closes a room normally when its sets could not be marked as played", async () => {
    vi.spyOn(CustomBuildStore.prototype, "markPlayed").mockRejectedValue(new Error("database offline"));
    const { room, players } = await openTable({ roomType: ROOM_TYPE_CUSTOM });
    await reachMainPhase(room, players);
    await room.disconnect();
    expect(roomRegistry.get(room.roomId)).toBeUndefined();
  });

  it("opens the rematch with the same build", async () => {
    const { set, room, players } = await openTable();
    await reachMainPhase(room, players);
    sendIntent({ player: players[1], intent: { type: "surrender" } });
    sendSeries(room, players[0], { action: "offerRematch", mode: RematchMode.FINISH_SERIES.value });
    sendSeries(room, players[1], { action: "answerRematch", accept: true });
    await vi.waitFor(() => expect(room.state.series.phase).toBe("choosing"));
    sendSeries(room, players[room.state.series.chooserSeat]!, { action: "chooseTurnOrder", goFirst: true });
    const next = await joinNextGame(room, 0);
    expect(next.room.state.customBuild).toBe(set.customBuild);
    await room.disconnect();
    expect(getRoomEngine(next.room).customMatch?.builds).toEqual([{ setId: set.setId, build: set.build }]);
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

  it.each([0, 1])("replays and continues a match after seat %i changed players before the start", async (seat) => {
    const lines: string[] = [];
    const removeSink = addLogSink((line) => lines.push(line));
    const replacement = await rooms.cards.createUser("Replacement");
    const seatPlayer = async (user: CustomCardsUser) => {
      const { customBuild, deck } = await rooms.createSet({ user });
      const options = { customBuild, deck, seed: seedWithCustomOpeningHands };
      return { customBuild, player: await rooms.join({ roomType: ROOM_TYPE_CUSTOM, user, options }) };
    };
    const seated = [await seatPlayer(author), await seatPlayer(other)];
    const { room } = seated[0]!.player;
    getClient(seated[seat]!.player).leave(CloseCode.CONSENTED);
    await vi.waitFor(() => expect(room.clients).toHaveLength(1));
    seated[seat] = await seatPlayer(replacement);
    const players = [seated[0]!.player, seated[1]!.player] as const;
    expect(players.map(({ roomId }) => roomId)).toEqual([room.roomId, room.roomId]);
    startTable(players);
    await reachMainPhase(room, players);
    getClient(players[1]).leave(CloseCode.CONSENTED);
    await vi.waitFor(() => expect(room.state.continueVsBotSeat).toBe(0));
    removeSink();
    const record = extractReplay(lines, room.state.matchLogId);
    expect(record.rules.customBuild).toBe(seated.map(({ customBuild }) => customBuild).join());
    const replay = await runReplay(record, { stopOnDivergence: true });
    replay.releaseCustomBuilds();
    expect(replay.divergences).toEqual([]);
    expect(replay.applied).toBe(record.inputs.length);
    await Reflect.get(room, "continueVsBot").call(room, getClient(players[0]));
    expect(room.state).toMatchObject({ practiceContinuation: true, gameOver: false });
  });

  it("replays a custom match from a file after its room closed", async () => {
    const lines: string[] = [];
    const removeSink = addLogSink((line) => lines.push(line));
    const { sets, players, room } = await openMatchedTable({ rooms });
    startTable(players);
    const active = await reachMainPhase(room, players);
    playCustomCard({ room, active, cardId: sets[room.state.turnSeat]!.cardId });
    await vi.waitFor(() => expect(room.state.players[0]!.battleArea).toHaveLength(1));
    await vi.waitFor(() => expect(room.state.players[0]!.hand).toHaveLength(5));
    sendIntent({ player: players[1], intent: { type: "surrender" } });
    await vi.waitFor(() => expect(room.state.gameOver).toBe(true));
    removeSink();
    const matchId = room.state.matchLogId;
    await room.disconnect();
    const areCardsLoaded = () => sets.some(({ cardId }) => getCardDefinition(cardId) !== undefined);
    expect(areCardsLoaded()).toBe(false);

    const cwd = mkdtempSync(join(tmpdir(), "aegis-custom-replay-"));
    writeFileSync(join(cwd, "api-2026-10-09-abcd.jsonl"), `${lines.join("\n")}\n`);
    const messages: string[] = [];
    const offline = { cwd, env: {}, out: () => undefined, err: (line: string) => messages.push(line) };
    const online = {
      ...offline,
      env: { PGHOST: "example" },
      connect: async () => ({ db: rooms.cards.accounts.pool, close: async () => undefined }),
    };
    const extract = { command: "extract", matchId, logDir: ".", out: "match.json" } as const;
    const replay = { command: "run", file: "match.json", json: false } as const;
    const missing = `custom build ${sets.map(({ customBuild }) => customBuild).join(",")}`;

    expect(await runCommand(extract, offline)).toBe(0);
    expect(messages).toEqual([expect.stringMatching(new RegExp(`${missing}.*DATABASE_URL`))]);
    await expect(runCommand(replay, offline)).rejects.toThrow(`custom build ${sets[0].customBuild}`);

    messages.length = 0;
    expect(await runCommand(extract, online)).toBe(0);
    expect(messages).toEqual([]);
    const file = readFileSync(join(cwd, "match.json"), "utf8");
    expect(file).not.toContain("First author");
    expect(await runCommand(replay, offline)).toBe(0);
    expect(await runCommand({ ...replay, export: "match.aegis-replay" }, offline)).toBe(0);
    expect(areCardsLoaded()).toBe(false);
    const scaffold = { command: "scaffold", file: "match.json", until: 4, out: "bug.test.ts" } as const;
    expect(await runCommand(scaffold, offline)).toBe(0);
    expect(JSON.parse(readFileSync(join(cwd, "bug.replay.json"), "utf8")).customBuilds).toHaveLength(2);

    const feedback = new FeedbackStore(rooms.cards.accounts);
    const report = { kind: "bug" as const, summary: "Summary", description: "Description", cardIds: [] };
    const reportId = await feedback.save(report, undefined, false);
    await feedback.saveReplay(reportId, extractReplay(lines, matchId));
    const reported = await feedback.replay(reportId);
    expect(reported?.customBuilds).toHaveLength(2);
    expect(await buildReportPlayback({ record: reported! })).toMatchObject({ matchesRecording: true });
    expect(await runCommand({ command: "fetch", reportId, out: "report.json" }, online)).toBe(0);
    expect(JSON.parse(readFileSync(join(cwd, "report.json"), "utf8"))).toEqual(reported);

    await rooms.cards.accounts.pool.query("DELETE FROM custom_set_builds WHERE set_id=$1", [sets[1].setId]);
    expect(await runCommand(extract, online)).toBe(0);
    expect(messages).toEqual([expect.stringContaining(`custom build ${sets[1].customBuild}, and this database`)]);
    rmSync(cwd, { recursive: true });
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
    sendIntent({ player: players[1], intent: { type: "surrender" } });
    await vi.waitFor(() => expect(readReplay(sent[0]!)?.mode).toBe("custom"));
    expect(await countRows("account_recent_matches")).toBe(0);
  });

  it("ends the match as a draw when a card of the second build fails", async () => {
    const { sets, players, room } = await openMatchedTable({ rooms, effects: [drawOnPlay], guestEffects: runaway });
    startTable(players);
    await reachMainPhase(room, players);
    sendIntent({ player: players[0], intent: { type: "endPhase" } });
    await vi.waitFor(() => expect(room.state).toMatchObject({ turnSeat: 1, phase: Phase.Breeding }));
    sendIntent({ player: players[1], intent: { type: "endPhase" } });
    await vi.waitFor(() => expect(room.state.phase).toBe(Phase.Main));
    playCustomCard({ room, active: players[1], cardId: sets[1].cardId });
    await vi.waitFor(() => expect(room.state.gameOver).toBe(true));
    expect(room.state).toMatchObject({ winnerSeat: -1, customFailureCardId: sets[1].cardId });
  });

  it("replays and exports a match between two builds and marks both sets played", async () => {
    const lines: string[] = [];
    const removeSink = addLogSink((line) => lines.push(line));
    const { sets, players, room } = await openMatchedTable({ rooms });
    const sent = startTable(players);
    const active = await reachMainPhase(room, players);
    playCustomCard({ room, active, cardId: sets[room.state.turnSeat]!.cardId });
    await vi.waitFor(() => expect(room.state.players[0]!.battleArea).toHaveLength(1));
    await vi.waitFor(() => expect(room.state.players[0]!.hand).toHaveLength(5));
    sendIntent({ player: players[1], intent: { type: "surrender" } });
    await vi.waitFor(() => expect(readReplay(sent[0]!)).toBeDefined());
    removeSink();
    const customBuild = sets.map((set) => set.customBuild).join(",");
    expect(readReplay(sent[0]!)!.frames.at(-1)!.state).toMatchObject({ customBuild });
    const record = extractReplay(lines, room.state.matchLogId);
    expect(record.rules.customBuild).toBe(customBuild);
    const replay = await runReplay(record, { stopOnDivergence: true });
    expect(replay.divergences).toEqual([]);
    expect(replay.state.customBuild).toBe(customBuild);
    const { file } = await exportPlayerReplay(record);
    expect(JSON.parse(gunzipSync(file).toString())).toMatchObject({ mode: "custom" });
    await vi.waitFor(async () => {
      const { rows } = await rooms.cards.accounts.pool.query(
        "SELECT id FROM custom_sets WHERE last_played_at IS NOT NULL",
      );
      expect(rows).toHaveLength(2);
    });
  });

  it("rebuilds a match between two builds when a player continues against a bot", async () => {
    const { sets, players, room } = await openMatchedTable({ rooms });
    startTable(players);
    await reachMainPhase(room, players);
    const engine = getRoomEngine(room);
    getClient(players[1]).leave(CloseCode.CONSENTED);
    await vi.waitFor(() => expect(room.state.continueVsBotSeat).toBe(0));
    await Reflect.get(room, "continueVsBot").call(room, getClient(players[0]));
    expect(getRoomEngine(room)).not.toBe(engine);
    expect(room.state).toMatchObject({
      gameOver: false,
      practiceContinuation: true,
      customBuild: sets.map((set) => set.customBuild).join(","),
    });
    expect(getRoomEngine(room).customMatch?.builds).toHaveLength(2);
  });

  it("keeps both builds and each player's deck in a rematch, and checks a changed deck", async () => {
    const { sets, players, room } = await openMatchedTable({ rooms });
    startTable(players);
    await reachMainPhase(room, players);
    sendIntent({ player: players[1], intent: { type: "surrender" } });
    sendSeries(room, players[0], { action: "offerRematch", mode: RematchMode.NEW_SERIES.value });
    sendSeries(room, players[1], { action: "answerRematch", accept: true });
    await vi.waitFor(() => expect(room.state.series.phase).toBe("deckSelection"));
    const chooseDeck = (seat: 0 | 1, deck: object) =>
      sendSeries(room, players[seat], { action: "chooseSeriesDeck", deck: { ...deck, deckName: "Chosen" } });
    chooseDeck(0, sets[1].deck);
    chooseDeck(1, sets[0].deck);
    expect(room.state.series.nextRoomId).toBe("");
    chooseDeck(0, sets[0].deck);
    chooseDeck(1, sets[1].deck);
    const next = await joinNextGame(room, 0);
    await joinNextGame(room, 1);
    expect(next.room.state.customBuild).toBe(sets.map((set) => set.customBuild).join(","));
    await vi.waitFor(() => expect(getRoomEngine(next.room).stagedDecks[1]).toBeDefined());
    expect(getRoomEngine(next.room).stagedDecks.map((deck) => deck!.mainDeck[0])).toEqual(
      sets.map((set) => set.cardId),
    );
    expect(getRoomEngine(next.room).customMatch?.builds).toHaveLength(2);
  });
});
