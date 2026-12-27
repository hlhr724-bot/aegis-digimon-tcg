import type { Client } from "colyseus";
import { afterEach, expect, it, vi } from "vitest";
import { AegisRoom } from "#api/rooms/AegisRoom";
import { RED_DECK } from "#api/engine/testDecks";

const rooms: AegisRoom[] = [];
const cardIds = [...new Set(RED_DECK.mainDeck)];
const hand = cardIds.slice(0, 5);

afterEach(() => {
  for (const room of rooms.splice(0)) {
    room.onDispose();
    room.clock.stop();
  }
});

function createRoom(options: Parameters<AegisRoom["onCreate"]>[0]) {
  const room = new AegisRoom();
  rooms.push(room);
  room.broadcast = vi.fn<() => boolean>(() => true) as AegisRoom["broadcast"];
  room.onCreate({ seed: 5, ...options });
  return room;
}

it.each([
  ["too few cards", { botRoom: true, openingHand: hand.slice(1) }],
  ["too many cards", { botRoom: true, openingHand: [...hand, hand[0]] }],
  ["a value that is not a card list", { botRoom: true, openingHand: "BT1-010" }],
  ["a casual room", { openingHand: hand }],
  ["a private room", { private: true, openingHand: hand }],
  ["a ranked room", { rankedRoom: true, openingHand: hand }],
  ["a story battle", { botRoom: true, storyBattleId: "dw1-001", openingHand: hand }],
])("refuses a chosen starting hand with %s", (_label, options) => {
  expect(() => createRoom(options)).toThrow("Invalid starting hand room");
});

it.each([
  ["a hand from the deck", hand, true],
  ["a card the deck lacks", [...hand.slice(1), "BT2-020"], false],
  ["more copies than the deck holds", Array<string>(5).fill(hand[0]!), false],
])("checks %s against the player's own deck", async (_label, openingHand, accepted) => {
  const room = createRoom({ botRoom: true, openingHand });
  const client = { sessionId: "human", send: vi.fn<() => void>() } as unknown as Client;
  expect(Boolean(await room.onAuth(client, { displayName: "Human", deck: RED_DECK }))).toBe(accepted);
});
