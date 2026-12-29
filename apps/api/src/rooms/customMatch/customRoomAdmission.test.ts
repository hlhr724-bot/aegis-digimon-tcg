import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ROOM_TYPE,
  ROOM_TYPE_BETA,
  ROOM_TYPE_BOT,
  ROOM_TYPE_CUSTOM,
  ROOM_TYPE_CUSTOM_BOT,
  ROOM_TYPE_CUSTOM_PRIVATE,
  ROOM_TYPE_MANUAL,
  ROOM_TYPE_MANUAL_PRIVATE,
  ROOM_TYPE_PRIVATE,
  ROOM_TYPE_UNLIMITED,
} from "@aegis/shared/protocol/messages";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { GameMode } from "@aegis/shared/manual/GameMode";
import type { CustomCardsUser } from "#api/customCards/customCardsServer.fixture";
import { roomRegistry } from "#api/rooms/AegisRoom";
import { startCustomRooms, type CustomRoomsServer } from "#api/rooms/customMatch/customRooms.fixture";

let rooms: CustomRoomsServer;
let author: CustomCardsUser;
let other: CustomCardsUser;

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

const customRoomTypes = [ROOM_TYPE_CUSTOM, ROOM_TYPE_CUSTOM_BOT, ROOM_TYPE_CUSTOM_PRIVATE];

describe("custom room admission", () => {
  it.each(customRoomTypes)("refuses %s while custom cards are off", async (roomType) => {
    const { customBuild, deck } = await rooms.createSet({ user: author });
    vi.stubEnv("AEGIS_CUSTOM_CARDS", "off");
    await expect(rooms.join({ roomType, user: author, options: { customBuild, deck } })).rejects.toThrow(
      "custom_cards_not_available",
    );
  });

  it("admits only staff while custom cards are limited to staff", async () => {
    const { customBuild, deck } = await rooms.createSet({ user: author });
    const staff = await rooms.cards.createUser("Staff", { isAdmin: true });
    vi.stubEnv("AEGIS_CUSTOM_CARDS", "staff");
    const options = { customBuild, deck };
    for (const user of [author, undefined]) {
      await expect(rooms.join({ roomType: ROOM_TYPE_CUSTOM, user, options })).rejects.toThrow(
        "custom_cards_not_available",
      );
    }
    await rooms.join({ roomType: ROOM_TYPE_CUSTOM, user: staff, options });
    await expect(rooms.join({ roomType: ROOM_TYPE_CUSTOM, user: other, options })).rejects.toThrow(
      "custom_cards_not_available",
    );
  });

  it("admits only staff and testers while custom cards are limited to testers", async () => {
    const { customBuild, deck } = await rooms.createSet({ user: author });
    const staff = await rooms.cards.createUser("Staff", { isAdmin: true });
    const tester = await rooms.cards.createUser("Tester");
    await rooms.cards.read({
      method: "PUT",
      path: `/account/admin/roles/${tester.id}`,
      user: staff,
      body: { roles: ["custom_cards_tester"] },
    });
    vi.stubEnv("AEGIS_CUSTOM_CARDS", "testers");
    const options = { customBuild, deck };
    for (const user of [author, undefined]) {
      await expect(rooms.join({ roomType: ROOM_TYPE_CUSTOM, user, options })).rejects.toThrow(
        "custom_cards_not_available",
      );
    }
    const { roomId } = await rooms.join({ roomType: ROOM_TYPE_CUSTOM, user: tester, options });
    await expect(rooms.join({ roomType: ROOM_TYPE_CUSTOM, user: other, options })).rejects.toThrow(
      "custom_cards_not_available",
    );
    expect((await rooms.join({ roomType: ROOM_TYPE_CUSTOM, user: staff, options })).roomId).toBe(roomId);
  });

  it.each([undefined, 7, "nonsense", "K7M4Q2XP:1", "K7M4Q2XP:0"])("refuses the build %j", async (customBuild) => {
    await expect(rooms.join({ roomType: ROOM_TYPE_CUSTOM, user: author, options: { customBuild } })).rejects.toThrow(
      "custom_build_not_found",
    );
  });

  it("refuses a blocked set, also for a guest of an open room", async () => {
    const { setId, customBuild, deck } = await rooms.createSet({ user: author });
    const options = { customBuild, deck };
    await rooms.join({ roomType: ROOM_TYPE_CUSTOM, user: author, options });
    await rooms.cards.accounts.pool.query("UPDATE custom_sets SET moderation_state='blocked' WHERE id=$1", [setId]);
    await expect(rooms.join({ roomType: ROOM_TYPE_CUSTOM, user: other, options })).rejects.toThrow(
      "custom_build_not_allowed",
    );
    await expect(rooms.join({ roomType: ROOM_TYPE_CUSTOM_PRIVATE, user: author, options })).rejects.toThrow(
      "custom_build_not_allowed",
    );
  });

  it("lets only the author play a preview build, and only against a bot", async () => {
    const { customBuild, deck } = await rooms.createSet({ user: author, kind: "preview" });
    const options = { customBuild, deck, botDeck: deck };
    for (const [roomType, user] of [
      [ROOM_TYPE_CUSTOM_BOT, other],
      [ROOM_TYPE_CUSTOM_BOT, undefined],
      [ROOM_TYPE_CUSTOM, author],
      [ROOM_TYPE_CUSTOM_PRIVATE, author],
    ] as const) {
      await expect(rooms.join({ roomType, user, options })).rejects.toThrow("custom_build_not_allowed");
    }
    const { room } = await rooms.join({ roomType: ROOM_TYPE_CUSTOM_BOT, user: author, options });
    expect(room.state.customBuild).toBe(customBuild);
  });

  it("fixes the queue settings whatever the client asks for", async () => {
    const { customBuild, deck } = await rooms.createSet({ user: author });
    const { roomId } = await rooms.reserve({
      roomType: ROOM_TYPE_CUSTOM,
      user: author,
      options: {
        customBuild,
        deck,
        customRoom: false,
        botRoom: true,
        private: true,
        gameMode: GameMode.MANUAL.value,
        format: "unlimited",
        bestOf: 3,
        allowRollback: true,
        matchTimer: false,
        storyBattleId: "forged",
      },
    });
    expect(roomRegistry.get(roomId)?.state).toMatchObject({
      customBuild,
      gameMode: GameMode.AUTOMATIC.value,
      format: "standard",
      allowRollback: false,
      matchTimer: true,
      roomCode: "",
    });
  });

  it("seats a private guest with the host's build and refuses another one", async () => {
    const { customBuild, deck } = await rooms.createSet({ user: author });
    const changed = await rooms.createSet({ user: other });
    const host = await rooms.join({ roomType: ROOM_TYPE_CUSTOM_PRIVATE, user: author, options: { customBuild, deck } });
    const { roomCode } = host.room.state;
    const lookup = await rooms.post("/room/lookup", { roomCode });
    expect(await lookup.json()).toMatchObject({ roomId: host.roomId, customBuild });
    const joinHost = (options: object) =>
      rooms.join({ roomType: host.roomId, method: "joinById", user: other, options: { roomCode, ...options } });
    await expect(joinHost({ customBuild: changed.customBuild, deck: changed.deck })).rejects.toThrow(
      "custom_build_mismatch",
    );
    await expect(joinHost({})).rejects.toThrow("custom_build_mismatch");
    expect((await joinHost({ customBuild, deck })).roomId).toBe(host.roomId);
  });

  it("accepts cards without a script only at a manual table", async () => {
    const { customBuild, deck } = await rooms.createSet({ user: author, effects: [] });
    const joinTable = (gameMode: GameMode) =>
      rooms.join({ roomType: ROOM_TYPE_CUSTOM_PRIVATE, user: author, options: { customBuild, deck, gameMode } });
    await expect(joinTable(GameMode.AUTOMATIC.value)).rejects.toThrow("has no script");
    const { room } = await joinTable(GameMode.MANUAL.value);
    expect(room.state.gameMode).toBe(GameMode.MANUAL.value);
    expect(room.state.players).toHaveLength(1);
  });

  it.each([
    ROOM_TYPE,
    ROOM_TYPE_UNLIMITED,
    ROOM_TYPE_BETA,
    ROOM_TYPE_PRIVATE,
    ROOM_TYPE_BOT,
    ROOM_TYPE_MANUAL,
    ROOM_TYPE_MANUAL_PRIVATE,
  ])("keeps a loaded custom deck out of %s", async (roomType) => {
    const { customBuild, cardId, deck } = await rooms.createSet({ user: author });
    await rooms.join({ roomType: ROOM_TYPE_CUSTOM, user: author, options: { customBuild, deck } });
    expect(getCardDefinition(cardId)).toBeDefined();
    const isManual = roomType === ROOM_TYPE_MANUAL || roomType === ROOM_TYPE_MANUAL_PRIVATE;
    const options = {
      deck,
      customRoom: true,
      gameMode: isManual ? GameMode.MANUAL.value : GameMode.AUTOMATIC.value,
      betaBattleMode: roomType === ROOM_TYPE_BETA,
      unlimited: roomType === ROOM_TYPE_UNLIMITED,
      ...(roomType === ROOM_TYPE_UNLIMITED && { format: "unlimited" }),
    };
    await expect(rooms.join({ roomType, user: other, options })).rejects.toThrow("is a custom card");
    await expect(rooms.join({ roomType, user: other, options: { ...options, customBuild } })).rejects.toThrow(
      "custom_build_mismatch",
    );
  });

  it("keeps a build loaded until the last room that uses it is gone", async () => {
    const { customBuild, cardId, deck } = await rooms.createSet({ user: author });
    const open = (user: CustomCardsUser) =>
      rooms.join({ roomType: ROOM_TYPE_CUSTOM_PRIVATE, method: "create", user, options: { customBuild, deck } });
    const first = await open(author);
    const second = await open(other);
    await first.room.disconnect();
    expect(getCardDefinition(cardId)).toBeDefined();
    await second.room.disconnect();
    expect(getCardDefinition(cardId)).toBeUndefined();
  });

  it("releases the build when the room cannot open", async () => {
    const { customBuild, cardId, deck } = await rooms.createSet({ user: author });
    const { room, ...host } = await rooms.join({
      roomType: ROOM_TYPE_CUSTOM_PRIVATE,
      user: author,
      options: { customBuild, deck },
    });
    const reopen = { customBuild, deck, roomCode: room.state.roomCode };
    await expect(
      rooms.join({ roomType: ROOM_TYPE_CUSTOM_PRIVATE, method: "create", user: other, options: reopen }),
    ).rejects.toThrow("still in use");
    await room.disconnect();
    host.close();
    expect(getCardDefinition(cardId)).toBeUndefined();
  });
});
