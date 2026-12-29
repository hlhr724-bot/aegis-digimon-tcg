import { CloseCode } from "colyseus";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { CUSTOM_QUEUE_ANY } from "@aegis/shared/customCards/customQueueAny";
import { ROOM_TYPE_CUSTOM, ROOM_TYPE_CUSTOM_PRIVATE } from "@aegis/shared/protocol/messages";
import { BlockStore } from "#api/blocks/BlockStore";
import type { CustomCardsUser } from "#api/customCards/startCustomCardsServer.fixture";
import { roomRegistry } from "#api/rooms/AegisRoom";
import { openMatchedTable } from "#api/rooms/customMatch/openMatchedTable.fixture";
import {
  startCustomRooms,
  type CustomRoomsServer,
  type RoomPlayer,
} from "#api/rooms/customMatch/startCustomRooms.fixture";

type CustomSet = Awaited<ReturnType<CustomRoomsServer["createSet"]>>;

let rooms: CustomRoomsServer;
let author: CustomCardsUser;
let other: CustomCardsUser;
let first: CustomSet;
let second: CustomSet;

beforeEach(async () => {
  vi.stubEnv("AEGIS_CUSTOM_CARDS", "everyone");
  rooms = await startCustomRooms();
  author = await rooms.cards.createUser("Author");
  other = await rooms.cards.createUser("Other");
  first = await rooms.createSet({ user: author });
  second = await rooms.createSet({ user: other });
});

afterEach(async () => {
  await rooms.close();
  vi.unstubAllEnvs();
});

function play({ customBuild, deck }: CustomSet, user: CustomCardsUser, options: object = {}): Promise<RoomPlayer> {
  return rooms.join({ roomType: ROOM_TYPE_CUSTOM, user, options: { customBuild, deck, ...options } });
}

function block({ setId }: CustomSet) {
  return rooms.cards.accounts.pool.query("UPDATE custom_sets SET moderation_state='blocked' WHERE id=$1", [setId]);
}

function leave({ room, sessionId }: RoomPlayer): void {
  room.clients.find((client) => client.sessionId === sessionId)!.leave(CloseCode.CONSENTED);
}

describe("custom queue", () => {
  it.each([false, true])("keeps blocked accounts apart with the same-version limit set to %s", async (limited) => {
    vi.stubEnv("AEGIS_CUSTOM_CARDS", undefined);
    const options = limited ? { customQueue: first.customBuild } : {};
    const waiting = await play(first, author, options);
    const blocker = limited ? other : author;
    const blocked = limited ? author : other;
    await new BlockStore(rooms.cards.accounts).block({ accountId: blocker.id, otherId: blocked.id });
    const separated = await play(limited ? first : second, other, options);
    expect(separated.roomId).not.toBe(waiting.roomId);
    const third = await rooms.cards.createUser("Third");
    const matched = await play(first, third, options);
    expect([waiting.roomId, separated.roomId]).toContain(matched.roomId);
  });

  it("checks a new block again between reservation and connection and leaves the seat open", async () => {
    const waiting = await play(first, author);
    const reservation = await rooms.reserve({
      roomType: ROOM_TYPE_CUSTOM,
      user: other,
      options: { customBuild: second.customBuild, deck: second.deck },
    });
    expect(reservation.roomId).toBe(waiting.roomId);
    await new BlockStore(rooms.cards.accounts).block({ accountId: author.id, otherId: other.id });
    await expect(rooms.connect(reservation)).rejects.toThrow("AEGIS_ROOM_FULL");
    const third = await rooms.cards.createUser("Third");
    expect((await play(second, third)).roomId).toBe(waiting.roomId);
  });

  it("matches players with different sets and shows both builds in seat order", async () => {
    const { sets, players, room } = await openMatchedTable({ rooms });
    expect(players[1].roomId).toBe(players[0].roomId);
    expect(room.state.customBuild).toBe(sets.map(({ customBuild }) => customBuild).join(","));
  });

  it("shows one build when both players use the same one", async () => {
    const waiting = await play(first, author);
    expect((await play(first, other, { customQueue: CUSTOM_QUEUE_ANY })).roomId).toBe(waiting.roomId);
    expect(waiting.room.state.customBuild).toBe(first.customBuild);
  });

  it("refuses a deck with cards of the opponent's set", async () => {
    const waiting = await play(first, author);
    await expect(play(second, other, { deck: first.deck })).rejects.toThrow("illegal deck");
    expect(getCardDefinition(second.cardId)).toBeUndefined();
    expect(waiting.room.state.customBuild).toBe(first.customBuild);
    expect((await play(second, other)).roomId).toBe(waiting.roomId);
  });

  it("matches a player who limits the queue only with the same set, version and limit", async () => {
    const open = await play(first, author);
    const limited = await play(first, other, { customQueue: first.customBuild });
    expect(limited.roomId).not.toBe(open.roomId);
    const third = await rooms.cards.createUser("Third");
    const otherLimit = await play(second, third, { customQueue: second.customBuild });
    expect([open.roomId, limited.roomId]).not.toContain(otherLimit.roomId);
    const fourth = await rooms.cards.createUser("Fourth");
    expect((await play(first, fourth, { customQueue: first.customBuild })).roomId).toBe(limited.roomId);
  });

  it("does not put a player without a queue choice in a limited room", async () => {
    const limited = await play(first, author, { customQueue: first.customBuild });
    expect((await play(first, other)).roomId).not.toBe(limited.roomId);
    const third = await rooms.cards.createUser("Third");
    await expect(
      rooms.join({
        roomType: limited.roomId,
        method: "joinById",
        user: third,
        options: { customBuild: first.customBuild, deck: first.deck },
      }),
    ).rejects.toThrow("custom_build_mismatch");
  });

  it("refuses a queue choice that is not the player's own build", async () => {
    const choices = [second.customBuild, "nonsense", "", 7, null];
    for (const customQueue of choices) {
      await expect(play(first, author, { customQueue })).rejects.toThrow("custom_build_mismatch");
    }
    const waiting = await play(first, author);
    for (const customQueue of choices) {
      await expect(play(first, other, { customQueue })).rejects.toThrow("custom_build_mismatch");
    }
    expect(waiting.room.clients).toHaveLength(1);
  });

  it("refuses a blocked or preview set and keeps the other player waiting", async () => {
    const waiting = await play(first, author);
    const preview = await rooms.createSet({ user: other, kind: "preview" });
    await expect(play(preview, other)).rejects.toThrow("custom_build_not_allowed");
    await block(second);
    await expect(play(second, other)).rejects.toThrow("custom_build_not_allowed");
    expect(waiting.room.clients).toHaveLength(1);
    const third = await rooms.cards.createUser("Third");
    expect((await play(first, third)).roomId).toBe(waiting.roomId);
  });

  it("closes a waiting room whose set was blocked, so the queue moves on", async () => {
    const waiting = await play(first, author);
    await block(first);
    await expect(play(second, other)).rejects.toThrow("custom_build_not_allowed");
    await vi.waitFor(() => expect(roomRegistry.get(waiting.roomId)).toBeUndefined());
    expect((await play(second, other)).roomId).not.toBe(waiting.roomId);
  });

  it.each([false, true])(
    "closes a waiting room when the next player brings the same blocked set, with the same-version limit set to %s",
    async (limited) => {
      const options = limited ? { customQueue: first.customBuild } : {};
      const waiting = await play(first, author, options);
      await block(first);
      await expect(play(first, other, options)).rejects.toThrow("custom_build_not_allowed");
      await vi.waitFor(() => expect(roomRegistry.get(waiting.roomId)).toBeUndefined());
    },
  );

  it("keeps a healthy waiting room open when the joiner may not use custom cards", async () => {
    vi.stubEnv("AEGIS_CUSTOM_CARDS", "staff");
    const [host, guest] = [
      await rooms.cards.createUser("Host staff", { isAdmin: true }),
      await rooms.cards.createUser("Guest staff", { isAdmin: true }),
    ];
    const waiting = await play(first, host);
    const match = Reflect.get(waiting.room, "customMatch");
    for (const account of [undefined, { id: other.id, isAdmin: false }]) {
      await expect(match.admit({ sessionId: "joiner", account, customBuild: second.customBuild })).rejects.toThrow(
        "custom_cards_not_available",
      );
    }
    expect(waiting.room.clients).toHaveLength(1);
    expect((await play(second, guest)).roomId).toBe(waiting.roomId);
  });

  it("keeps a private room open when the guest is refused because the set was blocked", async () => {
    const { customBuild, deck } = first;
    const options = { customBuild, deck };
    const host = await rooms.join({ roomType: ROOM_TYPE_CUSTOM_PRIVATE, user: author, options });
    await block(first);
    await expect(
      rooms.join({
        roomType: host.roomId,
        method: "joinById",
        user: other,
        options: { ...options, roomCode: host.room.state.roomCode },
      }),
    ).rejects.toThrow("custom_build_not_allowed");
    expect(roomRegistry.get(host.roomId)).toBe(host.room);
    expect(host.room.clients).toHaveLength(1);
  });

  it("refuses a spectator when either set is blocked", async () => {
    const { sets, room } = await openMatchedTable({ rooms });
    const match = Reflect.get(room, "customMatch");
    expect(await match.getRefusal(undefined)).toBeUndefined();
    await block(sets[1]);
    expect(await match.getRefusal(undefined)).toBe("custom_build_not_allowed");
  });

  it("updates the builds when a player leaves before the match starts", async () => {
    const waiting = await play(first, author);
    const opponent = await play(second, other);
    leave(waiting);
    await vi.waitFor(() => expect(opponent.room.state.customBuild).toBe(second.customBuild));
    const third = await rooms.cards.createUser("Third");
    const set = await rooms.createSet({ user: third });
    expect((await play(set, third)).roomId).toBe(waiting.roomId);
    expect(opponent.room.state.customBuild).toBe(`${set.customBuild},${second.customBuild}`);
    expect(getCardDefinition(first.cardId)).toBeUndefined();
    expect(getCardDefinition(second.cardId)).toBeDefined();
    expect(getCardDefinition(set.cardId)).toBeDefined();
    leave(opponent);
    await vi.waitFor(() => expect(getCardDefinition(second.cardId)).toBeUndefined());
    expect(getCardDefinition(set.cardId)).toBeDefined();
    await opponent.room.disconnect();
    for (const { cardId } of [first, second, set]) {
      expect(getCardDefinition(cardId)).toBeUndefined();
    }
  });

  it("counts open and limited waiting players", async () => {
    await play(first, author);
    await play(first, other, { customQueue: first.customBuild });
    expect(await rooms.cards.read({ method: "GET", path: "/community/custom-sets/queue" })).toEqual({
      anyWaitingCount: 1,
      sets: [{ setId: first.setId, build: first.build, waitingCount: 1 }],
    });
  });
});
