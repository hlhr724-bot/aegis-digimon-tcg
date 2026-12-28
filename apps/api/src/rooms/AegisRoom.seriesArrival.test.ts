import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { LocalPresence, matchMaker } from "colyseus";
import { SERIES_NEXT_GAME_JOIN_SECONDS } from "@aegis/shared";
import { RED_DECK } from "#api/engine/testDecks";
import { AegisRoom } from "#api/rooms/AegisRoom";
import { createSeriesDirectory, seriesDirectory, setSeriesDirectory } from "#api/rooms/series/SeriesDirectory";

const ROOM_NAME = "series-arrival";

async function openLaterGame(): Promise<AegisRoom> {
  await seriesDirectory().save({
    id: "series",
    nonce: "nonce",
    roomName: ROOM_NAME,
    bestOf: 3,
    matchTimer: false,
    timerStartSeconds: 300,
    results: [0],
    seats: [
      { token: "token-0", displayName: "Agumon", deck: RED_DECK },
      { token: "token-1", displayName: "Gabumon", deck: RED_DECK },
    ],
    firstSeat: 1,
  });
  const listing = await matchMaker.createRoom(ROOM_NAME, { seriesId: "series", seriesNonce: "nonce" });
  return matchMaker.getLocalRoomById(listing.roomId) as AegisRoom;
}

beforeAll(async () => {
  await matchMaker.setup(new LocalPresence());
  matchMaker.defineRoomType(ROOM_NAME, AegisRoom);
});

beforeEach(() => {
  setSeriesDirectory(createSeriesDirectory(new LocalPresence()));
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  await matchMaker.gracefullyShutdown();
});

it("keeps an empty next game open until the arrival deadline and then disposes it", async () => {
  const room = await openLaterGame();

  await vi.advanceTimersByTimeAsync((SERIES_NEXT_GAME_JOIN_SECONDS - 5) * 1000);
  expect(matchMaker.getLocalRoomById(room.roomId)).toBe(room);

  await vi.advanceTimersByTimeAsync(10_000);
  expect(room.state.series).toMatchObject({ phase: "over", endReason: "aborted" });
  expect(matchMaker.getLocalRoomById(room.roomId)).toBeUndefined();
});
