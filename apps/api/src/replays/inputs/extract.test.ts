import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { extractReplay, extractReplayFromLogDir, ReplayExtractionError, sanitizeIntent } from "./extract.js";
import { CHAT_TEXT, HUMAN_NAME, HUMAN_SESSION, recordRoomMatch, type RecordedRoomMatch } from "./roomMatch.fixture.js";
import { REPLAY_FORMAT } from "./types.js";

let first: RecordedRoomMatch;
let second: RecordedRoomMatch;

beforeAll(async () => {
  first = await recordRoomMatch({ seed: 20260914 });
  second = await recordRoomMatch({ seed: 7 });
});

/** The two matches' lines interleaved, as one process serving both rooms would write them. */
function interleaved(): string[] {
  const lines: string[] = [];
  for (let index = 0; index < Math.max(first.lines.length, second.lines.length); index++) {
    if (index < first.lines.length) lines.push(first.lines[index]!);
    if (index < second.lines.length) lines.push(second.lines[index]!);
  }
  return lines;
}

describe("extractReplay", () => {
  it("preserves a tournament banlist snapshot in seat inputs", () => {
    const banlistCards = [{ cardId: "BT5-109", status: "banned", allowedCopies: 0 }];
    const lines = first.lines.map((line) => {
      const entry = JSON.parse(line);
      if (entry.data?.[0] === "replay.seat") {
        entry.data[1].deckRules = { ...entry.data[1].deckRules, banlistCards };
      }
      return JSON.stringify(entry);
    });
    const replay = extractReplay(lines, first.matchId);
    const seats = replay.inputs.filter((input) => input.kind === "seat");
    expect(seats.length).toBeGreaterThan(0);
    for (const seat of seats) expect(seat.deckRules.banlistCards).toEqual(banlistCards);
  });

  it("builds a versioned record of the match and nothing else", () => {
    const record = extractReplay(first.lines, first.matchId);

    expect(record).toMatchObject({
      format: REPLAY_FORMAT,
      matchId: first.matchId,
      seed: 20260914,
      randomKey: expect.stringMatching(/^[a-f0-9]{64}$/),
      rules: { deckFormat: "standard", unlimited: false, betaBattle: false, keepTurnOpenWithoutActions: true },
    });
    expect(record.seats[0].bot).toBeUndefined();
    expect(record.seats[1].bot).toBe(true);
    expect(record.seats[0].deck.mainDeck).toHaveLength(50);
    expect(record.inputs.slice(0, 4).map((input) => input.kind)).toEqual(["seat", "intent", "seat", "startMatch"]);
  });

  it("keeps when each input was logged, measured from the header", () => {
    const record = extractReplay(first.lines, first.matchId);
    const times = record.inputs.map((input) => input.atMs);

    expect(times.every((time) => typeof time === "number" && time >= 0)).toBe(true);
    for (let index = 1; index < times.length; index++) expect(times[index]).toBeGreaterThanOrEqual(times[index - 1]!);
    expect(times.at(-1)).toBeGreaterThan(0);
  });

  it("leaves times out of records whose lines carry no timestamp", () => {
    const untimed = first.lines.map((line) => {
      const entry = JSON.parse(line);
      delete entry.timestamp;
      return JSON.stringify(entry);
    });

    for (const input of extractReplay(untimed, first.matchId).inputs) expect(input).not.toHaveProperty("atMs");
  });

  it("keeps a well-formed match clock and drops a malformed one", () => {
    const clock = { remainingMs: [245_000, 120_500], presentingMs: [0, 1_200], runningSeat: 1 };
    let intents = 0;
    const lines = first.lines.map((line) => {
      const entry = JSON.parse(line);
      if (entry.data?.[0] === "intent.received") {
        intents += 1;
        entry.data[1].clock = intents === 1 ? clock : { remainingMs: [1, "x"], presentingMs: [0, 0] };
      }
      return JSON.stringify(entry);
    });

    const received = extractReplay(lines, first.matchId).inputs.filter((input) => input.kind === "intent");
    expect(received[0]!.clock).toEqual(clock);
    expect(received[1]).not.toHaveProperty("clock");
  });

  it("keeps auto-ending empty turns for matches recorded before live rooms kept them open", () => {
    const legacy = first.lines.map((line) => {
      const entry = JSON.parse(line);
      if (entry.data?.[0] === "replay.header") delete entry.data[1].keepTurnOpenWithoutActions;
      return JSON.stringify(entry);
    });

    expect(extractReplay(legacy, first.matchId).rules).not.toHaveProperty("keepTurnOpenWithoutActions");
  });

  it("extracts portable fixture preparation while stripping nested author metadata", () => {
    const fixture = {
      memory: 3,
      turnSeat: 0,
      turnCount: 0,
      isFirstPlayersFirstTurn: false,
      board: { 0: { hand: [{ card: "BT1-009", as: "rookie", displayName: HUMAN_NAME }], chat: CHAT_TEXT } },
      sessionId: HUMAN_SESSION,
    };
    const lines = first.lines.map((line) => {
      const entry = JSON.parse(line);
      if (entry.data?.[0] === "replay.input" && entry.data[1]?.kind === "startMatch") {
        entry.data[1] = { ...entry.data[1], kind: "startScenarioFixture", fixture };
      }
      return JSON.stringify(entry);
    });
    const replay = extractReplay(lines, first.matchId);
    const input = replay.inputs.find((input) => input.kind === "startScenarioFixture");
    expect(input).toMatchObject({
      kind: "startScenarioFixture",
      fixture: { board: { 0: { hand: [{ card: "BT1-009", as: "rookie" }] } } },
    });
    expect(input && JSON.stringify(input)).not.toContain(HUMAN_NAME);
    expect(input && JSON.stringify(input)).not.toContain(CHAT_TEXT);
    expect(input && JSON.stringify(input)).not.toContain(HUMAN_SESSION);
  });

  it("ignores other matches and malformed or truncated lines", () => {
    const noisy = [
      "not json at all",
      first.lines[3]!.slice(0, 40), // a write cut off mid-line
      JSON.stringify({ matchId: first.matchId, data: "no array" }),
      JSON.stringify({ matchId: first.matchId, data: ["intent.received", { seat: 0, intent: { type: "ready" } }] }),
      ...interleaved(),
      '{"matchId":"' + first.matchId + '","data":["intent.received",{"seat":0,',
    ];

    expect(extractReplay(noisy, first.matchId)).toEqual(extractReplay(first.lines, first.matchId));
    expect(extractReplay(noisy, second.matchId)).toEqual(extractReplay(second.lines, second.matchId));
  });

  it("keeps no chat, session, name or room identity", () => {
    const serialized = JSON.stringify(extractReplay(first.lines, first.matchId));
    const roomIds = first.lines.map((line) => (JSON.parse(line) as { roomId?: string }).roomId).filter(Boolean);

    expect(first.lines.join("\n")).toContain(CHAT_TEXT); // the room did log the chat
    expect(first.lines.join("\n")).toContain(HUMAN_SESSION);
    const secrets = [CHAT_TEXT, HUMAN_SESSION, HUMAN_NAME, "sessionId", "displayName", "roomCode", "chat", ...roomIds];
    expect(secrets.filter((secret) => serialized.includes(secret as string))).toEqual([]);
  });

  it("keeps where each player clicked, in match time and apart from the engine inputs", () => {
    const headerLine = JSON.parse(first.lines.find((line) => line.includes("replay.header"))!);
    const clickLine = (seat: number, delayMs: number, clicks: unknown[]) =>
      JSON.stringify({
        ...headerLine,
        timestamp: new Date(Date.parse(headerLine.timestamp) + delayMs).toISOString(),
        data: ["replay.clicks", { replaySeq: 9_000 + delayMs, seat, viewport: [1920, 945], clicks }],
      });
    const record = extractReplay(
      [
        ...first.lines,
        clickLine(1, 2_000, [{ ageMs: 100, target: "div.game-permanent perm-you perm-3" }]),
        clickLine(0, 2_500, [
          { ageMs: 900, target: "button.attack", source: "mouse", x: 1455, y: 420, note: "private" },
          { ageMs: 50, target: "Name <someone@example.com>" },
        ]),
      ],
      first.matchId,
    );

    expect(record.clicks).toEqual([
      { seat: 0, atMs: 1_600, target: "button.attack", source: "mouse", x: 1455, y: 420, viewport: [1920, 945] },
      { seat: 1, atMs: 1_900, target: "div.game-permanent perm-you perm-3", viewport: [1920, 945] },
    ]);
    expect(record.inputs).toEqual(extractReplay(first.lines, first.matchId).inputs);
  });

  it("keeps the latest clicks of each player, so one cannot push out the other's", () => {
    const headerLine = JSON.parse(first.lines.find((line) => line.includes("replay.header"))!);
    const clickLine = (seat: number, delayMs: number) =>
      JSON.stringify({
        ...headerLine,
        timestamp: new Date(Date.parse(headerLine.timestamp) + delayMs).toISOString(),
        data: [
          "replay.clicks",
          { replaySeq: 9_000 + delayMs, seat, viewport: [1920, 945], clicks: [{ ageMs: 0, target: "button.attack" }] },
        ],
      });
    const flood = Array.from({ length: 1_200 }, (_, index) => clickLine(1, 1_000 + index));
    const clicks = extractReplay([...first.lines, clickLine(0, 500), ...flood], first.matchId).clicks!;

    expect(clicks.filter((click) => click.seat === 0)).toHaveLength(1);
    expect(clicks.filter((click) => click.seat === 1)).toHaveLength(1_000);
    expect(clicks.at(-1)!.atMs).toBe(2_199);
  });

  it("keeps only the fields each intent type defines, so a client cannot stuff extra data in", () => {
    const stuffed = first.lines.map((line) => {
      const parsed = JSON.parse(line) as { data: [string, { intent?: Record<string, unknown> }] };
      if (parsed.data[0] !== "intent.received" || !parsed.data[1].intent) return line;
      parsed.data[1].intent = { ...parsed.data[1].intent, note: "my email is someone@example.com" };
      return JSON.stringify(parsed);
    });
    expect(stuffed.join("\n")).toContain("someone@example.com"); // the room logs what the client sent

    const record = extractReplay(stuffed, first.matchId);

    expect(JSON.stringify(record)).not.toContain("someone@example.com");
    expect(record).toEqual(extractReplay(first.lines, first.matchId));
    expect(sanitizeIntent({ type: "notAnIntent", payload: "x" })).toEqual({ type: "notAnIntent" });
    expect(sanitizeIntent({ type: "endPhase", source: "gamepad", extra: 1 })).toEqual({
      type: "endPhase",
      source: "gamepad",
    });
    expect(sanitizeIntent({ type: "attack", attackerPermanentId: "p1", target: { kind: "player" }, extra: 1 })).toEqual(
      {
        type: "attack",
        attackerPermanentId: "p1",
        target: { kind: "player" },
      },
    );
  });

  it("fails clearly without the header that carries the seed", () => {
    const headless = first.lines.filter((line) => !line.includes('"replay.header"'));

    expect(() => extractReplay(headless, first.matchId)).toThrow(ReplayExtractionError);
    expect(() => extractReplay(headless, first.matchId)).toThrow(/seed/);
    expect(() => extractReplay(second.lines, first.matchId)).toThrow(/No replay.header/);
  });

  it("fails clearly when a seat never got a deck", () => {
    const botless = first.lines.filter((line) => !(line.includes('"replay.seat"') && line.includes('"bot":true')));

    expect(() => extractReplay(botless, first.matchId)).toThrow(ReplayExtractionError);
    expect(() => extractReplay(botless, first.matchId)).toThrow(/seat 1/);
  });
});

describe("extractReplayFromLogDir", () => {
  let dir: string;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "aegis-replay-"));
    // Segment names carry a random UUID, so they do not sort in the order they were written:
    // here the later half of the match sorts first.
    const lines = interleaved();
    const half = Math.floor(lines.length / 2);
    writeFileSync(join(dir, "api-2026-10-09-ffff.jsonl"), lines.slice(0, half).join("\n") + "\n");
    writeFileSync(join(dir, "api-2026-10-09-0000.jsonl"), lines.slice(half).join("\n") + '\n{"truncated":');
    writeFileSync(join(dir, "unrelated.log"), first.lines.join("\n"));
  });

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("reads every api-*.jsonl segment and orders the match by its own ordinal", async () => {
    expect(await extractReplayFromLogDir(dir, first.matchId)).toEqual(extractReplay(first.lines, first.matchId));
    expect(await extractReplayFromLogDir(dir, second.matchId)).toEqual(extractReplay(second.lines, second.matchId));
  });
});
