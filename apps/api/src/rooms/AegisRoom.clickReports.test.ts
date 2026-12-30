import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Client } from "colyseus";
import { MAX_REPORTED_CLICKS } from "@aegis/shared/protocol/ClickReport";
import { PRESENTATION_CHANNEL } from "@aegis/shared/protocol/presentation";
import { AegisRoom } from "#api/rooms/AegisRoom";
import { addMatchReplayLogSink } from "#api/logger";

const click = { ageMs: 120, target: "button.attack game.attack", source: "mouse", x: 1455, y: 420 };
const report = { rollbackRevision: 0, viewport: [1920, 945], clicks: [click] };

let logged: Record<string, unknown>[];
let stopLogging: () => void;

beforeEach(() => {
  logged = [];
  stopLogging = addMatchReplayLogSink((_matchId, line) => {
    const [name, payload] = JSON.parse(line).data;
    if (name === "replay.clicks") {
      logged.push(payload);
    }
  });
});
afterEach(() => stopLogging());

function createSeatedRoom() {
  const room = new AegisRoom();
  room.lock = vi.fn<AegisRoom["lock"]>(async () => {});
  room.unlock = vi.fn<AegisRoom["unlock"]>(async () => {});
  room.broadcast = vi.fn<AegisRoom["broadcast"]>(() => true);
  room.onCreate({ seed: 1 });
  room.broadcastPatch = vi.fn<AegisRoom["broadcastPatch"]>(() => false);
  const [player, stranger] = ["session-a", "session-b"].map(
    (sessionId) => ({ sessionId, send: vi.fn<Client["send"]>(), view: undefined }) as unknown as Client,
  ) as [Client, Client];
  room.clients.push(player);
  room.onJoin(player, { displayName: "Agumon", deck: { mainDeck: [], eggDeck: [] } });
  vi.mocked(player.send).mockClear();
  return { room, player, stranger };
}

function sendReport(room: AegisRoom, client: Client, payload: unknown): void {
  const { events } = (
    room as unknown as { onMessageEvents: { events: Record<string, ((...args: unknown[]) => void)[]> } }
  ).onMessageEvents;
  for (const handler of events["*"] ?? []) {
    handler(client, PRESENTATION_CHANNEL, payload);
  }
}

it("saves a seated player's clicks with the match replay and answers nothing", () => {
  const { room, player } = createSeatedRoom();
  sendReport(room, player, report);
  expect(logged).toEqual([{ replaySeq: expect.any(Number), seat: 0, viewport: [1920, 945], clicks: [click] }]);
  expect(player.send).not.toHaveBeenCalled();
});

it("ignores clicks from someone without a seat", () => {
  const { room, stranger } = createSeatedRoom();
  sendReport(room, stranger, report);
  expect(logged).toEqual([]);
});

it.each([
  ["no window size", { ...report, viewport: undefined }],
  ["a list instead of clicks", { ...report, clicks: "button.attack" }],
  ["free text as the target", { ...report, clicks: [{ ...click, target: "Hello, <Agumon>!" }] }],
  ["a negative age", { ...report, clicks: [{ ...click, ageMs: -1 }] }],
])("drops a report with %s", (_name, payload) => {
  const { room, player } = createSeatedRoom();
  sendReport(room, player, payload);
  expect(logged).toEqual([]);
});

it("limits how many clicks one player can write to the log", () => {
  const { room, player } = createSeatedRoom();
  const flood = { ...report, clicks: Array.from({ length: MAX_REPORTED_CLICKS + 20 }, () => click) };
  for (let index = 0; index < 20; index++) {
    sendReport(room, player, flood);
  }
  expect(logged).toHaveLength(5);
  expect(logged[0]!.clicks).toHaveLength(MAX_REPORTED_CLICKS);
});
