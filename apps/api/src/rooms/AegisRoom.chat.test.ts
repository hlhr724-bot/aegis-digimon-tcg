import { afterEach, describe, expect, it, vi } from "vitest";
import type { Client } from "colyseus";
import { CHAT_CHANNEL, CHAT_COOLDOWN_MS, type ChatBroadcast } from "@aegis/shared";
import type { AccountStore } from "#api/accounts/AccountStore";
import { AegisRoom } from "./AegisRoom.js";

const EMPTY_DECK = { mainDeck: [], eggDeck: [] };

class ChatRoom extends AegisRoom {
  protected override accounts(): AccountStore {
    return { pool: { query: async () => ({ rows: [] }) } } as unknown as AccountStore;
  }
}

function fakeClient(sessionId: string, chats?: ChatBroadcast[]): Client {
  return {
    sessionId,
    send: vi.fn<Client["send"]>((type, message) => {
      if (type === CHAT_CHANNEL) {
        chats?.push(message as ChatBroadcast);
      }
    }),
    view: undefined,
  } as unknown as Client;
}

function makeRoom(options: Parameters<AegisRoom["onCreate"]>[0] = {}): { room: AegisRoom; chats: ChatBroadcast[] } {
  const room = new ChatRoom();
  room.lock = vi.fn<() => Promise<void>>(async () => {});
  room.unlock = vi.fn<() => Promise<void>>(async () => {});
  room.setMatchmaking = vi.fn<() => Promise<void>>(async () => {});
  const chats: ChatBroadcast[] = [];
  room.broadcast = vi.fn<(type: string, message: unknown) => boolean>((type, message) => {
    if (type === CHAT_CHANNEL) chats.push(message as ChatBroadcast);
    return true;
  }) as AegisRoom["broadcast"];
  room.onCreate({ seed: 1, ...options });
  return { room, chats };
}

function joinBothSeats(room: AegisRoom, chats?: ChatBroadcast[]): [Client, Client] {
  const a = fakeClient("session-a", chats);
  const b = fakeClient("session-b");
  room.clients.push(a);
  room.onJoin(a, { displayName: "A", deck: EMPTY_DECK });
  room.clients.push(b);
  room.onJoin(b, { displayName: "B", deck: EMPTY_DECK });
  const accountByClient = Reflect.get(room, "accountByClient") as Map<string, string>;
  accountByClient.set(a.sessionId, "account-a");
  accountByClient.set(b.sessionId, "account-b");
  return [a, b];
}

function chatSender(room: AegisRoom): (client: Client, payload: unknown) => Promise<void> {
  return (room as unknown as { handleChat: (c: Client, p: unknown) => Promise<void> }).handleChat.bind(room);
}

function watch(room: AegisRoom, sessionId: string): void {
  (Reflect.get(room, "spectatorClients") as Set<string>).add(sessionId);
  (Reflect.get(room, "spectatorIdentities") as Map<string, { id: string }>).set(sessionId, { id: sessionId });
}

describe("AegisRoom chat", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("broadcasts a seated player's emote and text with the sender's seat", async () => {
    const { room, chats } = makeRoom();
    try {
      const [a, b] = joinBothSeats(room, chats);
      const send = chatSender(room);
      const now = vi.spyOn(Date, "now").mockReturnValue(10_000);
      await send(a, { kind: "emote", emote: "offense" });
      now.mockReturnValue(10_000 + CHAT_COOLDOWN_MS);
      await send(a, { kind: "text", text: "  good   luck " });
      await send(b, { kind: "emote", emote: "praise" });
      expect(chats).toEqual([
        { sender: { kind: "player", seat: 0 }, message: { kind: "emote", emote: "offense" } },
        { sender: { kind: "player", seat: 0 }, message: { kind: "text", text: "good luck" } },
        { sender: { kind: "player", seat: 1 }, message: { kind: "emote", emote: "praise" } },
      ]);
    } finally {
      room.onDispose();
    }
  });

  it("masks blocked words before broadcasting text", async () => {
    const { room, chats } = makeRoom();
    try {
      const [a] = joinBothSeats(room, chats);
      await chatSender(room)(a, { kind: "text", text: "what the fuck" });
      expect(chats.map((chat) => chat.message)).toEqual([{ kind: "text", text: "what the ****" }]);
    } finally {
      room.onDispose();
    }
  });

  it("drops a second message from the same seat inside the cooldown", async () => {
    const { room, chats } = makeRoom();
    try {
      const [a] = joinBothSeats(room, chats);
      const send = chatSender(room);
      const now = vi.spyOn(Date, "now").mockReturnValue(10_000);
      await send(a, { kind: "emote", emote: "offense" });
      now.mockReturnValue(10_000 + CHAT_COOLDOWN_MS - 1);
      await send(a, { kind: "emote", emote: "defense" });
      expect(chats.map((chat) => chat.message)).toEqual([{ kind: "emote", emote: "offense" }]);
    } finally {
      room.onDispose();
    }
  });

  it("names spectators by their cleaned join name, numbers them, and gives each its own cooldown", async () => {
    const { room, chats } = makeRoom();
    try {
      joinBothSeats(room, chats);
      const internals = room as unknown as { spectatorJoinNames: Map<string, string> };
      for (const [sessionId, name] of [
        ["watcher-a", "  Gabumon \n Fan  "],
        ["watcher-b", "A"],
        ["watcher-c", "caralho"],
      ] as const) {
        watch(room, sessionId);
        internals.spectatorJoinNames.set(sessionId, name);
      }
      room.clients.push(fakeClient("watcher-a", chats));
      const send = chatSender(room);
      vi.spyOn(Date, "now").mockReturnValue(10_000);
      await send(fakeClient("watcher-b"), { kind: "text", text: "nice play" });
      await send(fakeClient("watcher-a"), { kind: "emote", emote: "praise" });
      await send(fakeClient("watcher-c"), { kind: "emote", emote: "scold" });
      await send(fakeClient("watcher-b"), { kind: "text", text: "too soon" });
      expect(chats.map((chat) => chat.sender)).toEqual([
        // "A" is a player's name, and a spectator must not pass as a player.
        { kind: "spectator", sessionId: "watcher-b", number: 1 },
        { kind: "spectator", sessionId: "watcher-a", number: 2, name: "Gabumon Fan" },
        { kind: "spectator", sessionId: "watcher-c", number: 3 },
      ]);
    } finally {
      room.onDispose();
    }
  });

  it("silently ignores clients that are neither seated nor watching, and invalid payloads", async () => {
    const { room, chats } = makeRoom();
    try {
      const [a] = joinBothSeats(room, chats);
      const send = chatSender(room);
      await send(fakeClient("stranger"), { kind: "emote", emote: "scold" });
      await send(a, { kind: "emote", emote: "digivolve" });
      await send(a, { kind: "text", text: "   " });
      expect(chats).toEqual([]);
      expect(a.send).not.toHaveBeenCalled();
    } finally {
      room.onDispose();
    }
  });
});

it("isolates player and spectator messages and emotes using server-owned roles", async () => {
  const { room } = makeRoom();
  try {
    const players = joinBothSeats(room);
    const spectators = [fakeClient("watcher-one"), fakeClient("watcher-two")];
    const stranger = fakeClient("unseated");
    for (const spectator of spectators) {
      watch(room, spectator.sessionId);
      room.clients.push(spectator);
    }
    room.clients.push(stranger);
    const send = chatSender(room);
    const now = vi.spyOn(Date, "now").mockReturnValue(10_000);
    await send(players[0], { kind: "text", text: "players only", sender: { kind: "spectator" } });
    await send(spectators[0]!, { kind: "text", text: "spectators only", sender: { kind: "player", seat: 0 } });
    now.mockReturnValue(10_000 + CHAT_COOLDOWN_MS);
    await send(players[1], { kind: "emote", emote: "praise" });
    await send(spectators[1]!, { kind: "emote", emote: "scold" });
    for (const player of players) {
      expect(player.send).toHaveBeenCalledWith(CHAT_CHANNEL, {
        sender: { kind: "player", seat: 0 },
        message: { kind: "text", text: "players only" },
      });
      expect(player.send).toHaveBeenCalledWith(CHAT_CHANNEL, {
        sender: { kind: "player", seat: 1 },
        message: { kind: "emote", emote: "praise" },
      });
      expect(vi.mocked(player.send).mock.calls.filter(([channel]) => channel === CHAT_CHANNEL)).toHaveLength(2);
    }
    for (const spectator of spectators) {
      expect(spectator.send).toHaveBeenCalledWith(CHAT_CHANNEL, {
        sender: { kind: "spectator", sessionId: "watcher-one", number: 1 },
        message: { kind: "text", text: "spectators only" },
      });
      expect(spectator.send).toHaveBeenCalledWith(CHAT_CHANNEL, {
        sender: { kind: "spectator", sessionId: "watcher-two", number: 2 },
        message: { kind: "emote", emote: "scold" },
      });
      expect(spectator.send).toHaveBeenCalledTimes(2);
    }
    expect(stranger.send).not.toHaveBeenCalled();
    expect(room.broadcast).not.toHaveBeenCalledWith(CHAT_CHANNEL, expect.anything());
  } finally {
    room.onDispose();
    vi.restoreAllMocks();
  }
});

function chatTexts(client: Client): string[] {
  return vi
    .mocked(client.send)
    .mock.calls.filter(([channel]) => channel === CHAT_CHANNEL)
    .map(([, broadcast]) => broadcast as unknown as ChatBroadcast)
    .map(({ sender, message }) => `${sender.kind}: ${message.kind === "text" ? message.text : message.kind}`);
}

async function exchangeMessages(room: AegisRoom) {
  const [player] = joinBothSeats(room);
  const spectator = fakeClient("watcher");
  const stranger = fakeClient("unseated");
  watch(room, spectator.sessionId);
  room.clients.push(spectator, stranger);
  await chatSender(room)(player, { kind: "text", text: "hello" });
  await chatSender(room)(spectator, { kind: "text", text: "nice play" });
  return { player: chatTexts(player), spectator: chatTexts(spectator), stranger: chatTexts(stranger) };
}

describe("chat shared between players and spectators", () => {
  it("delivers every message to both sides when the host of a private room turns it on", async () => {
    const { room } = makeRoom({ private: true, spectatorsCanChat: true });
    try {
      expect(room.privateRoomInfo().spectatorsCanChat).toBe(true);
      expect(await exchangeMessages(room)).toEqual({
        player: ["player: hello", "spectator: nice play"],
        spectator: ["player: hello", "spectator: nice play"],
        stranger: [],
      });
    } finally {
      room.onDispose();
    }
  });

  it.each([
    ["a private room without the option", { private: true }],
    ["a private room with a malformed option", { private: true, spectatorsCanChat: "true" as unknown as boolean }],
    ["a public room", { spectatorsCanChat: true }],
    ["a public manual room", { manualRoom: true, spectatorsCanChat: true }],
    ["a ranked room", { rankedRoom: true, private: true, spectatorsCanChat: true }],
    ["a tournament room", { tournamentRoom: true, private: true, spectatorsCanChat: true }],
  ])("keeps both sides apart in %s", async (_name, options) => {
    const { room } = makeRoom(options);
    try {
      expect(room.state.spectatorsCanChat).toBe(false);
      expect(await exchangeMessages(room)).toEqual({
        player: ["player: hello"],
        spectator: ["spectator: nice play"],
        stranger: [],
      });
    } finally {
      room.onDispose();
    }
  });
});
