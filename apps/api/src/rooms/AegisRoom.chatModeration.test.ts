import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Client } from "colyseus";
import { CHAT_REFUSAL_CHANNEL } from "@aegis/shared/chat/ChatRefusal";
import { CHAT_REPORT_CHANNEL } from "@aegis/shared/chat/ChatReportUpdate";
import { CHAT_CHANNEL, CHAT_COOLDOWN_MS } from "@aegis/shared/protocol/chat";
import { AccountStore, type Account } from "#api/accounts/AccountStore";
import { AccountSanctionStore } from "#api/accounts/sanctions/AccountSanctionStore";
import { BlockStore } from "#api/blocks/BlockStore";
import { createMemoryPool } from "#api/db/memoryPool.fixture";
import { AegisRoom } from "#api/rooms/AegisRoom";

type RoomInternals = {
  accountByClient: Map<string, string>;
  spectatorClients: Set<string>;
  spectatorIdentities: Map<string, { id: string; displayName: string }>;
  handleChat: (client: Client, payload: unknown) => Promise<void>;
};

const TEXT = { kind: "text", text: "hello" };
const EMOTE = { kind: "emote", emote: "praise" };

let accounts: AccountStore;
let first: Account;
let second: Account;
let room: AegisRoom;
let clock: number;

class ModeratedRoom extends AegisRoom {
  protected override accounts(): AccountStore {
    return accounts;
  }
}

function internals(): RoomInternals {
  return room as unknown as RoomInternals;
}

function connect(sessionId: string): Client {
  const client = { sessionId, send: vi.fn<Client["send"]>(), view: undefined } as unknown as Client;
  room.clients.push(client);
  return client;
}

function seat(sessionId: string, accountId?: string): Client {
  const client = connect(sessionId);
  room.onJoin(client, { displayName: sessionId, deck: { mainDeck: [], eggDeck: [] } });
  if (accountId) {
    internals().accountByClient.set(sessionId, accountId);
  }
  return client;
}

async function say(client: Client, payload: unknown): Promise<void> {
  clock += CHAT_COOLDOWN_MS;
  await internals().handleChat(client, payload);
}

function received(client: Client, channel: string): unknown[] {
  return vi
    .mocked(client.send)
    .mock.calls.filter(([type]) => type === channel)
    .map(([, message]) => message);
}

beforeEach(async () => {
  accounts = new AccountStore(createMemoryPool());
  first = await accounts.accountForIdentity("email", "first@test.invalid", "First");
  second = await accounts.accountForIdentity("email", "second@test.invalid", "Second");
  clock = Date.now();
  vi.spyOn(Date, "now").mockImplementation(() => clock);
  room = new ModeratedRoom();
  room.lock = vi.fn<() => Promise<void>>(async () => {});
  room.unlock = vi.fn<() => Promise<void>>(async () => {});
  room.setMatchmaking = vi.fn<() => Promise<void>>(async () => {});
  room.onCreate({ seed: 1, private: true, spectatorsCanChat: true });
});

afterEach(async () => {
  room.onDispose();
  vi.restoreAllMocks();
  await accounts.close();
});

describe("match chat moderation", () => {
  it("lets guests send emotes but refuses their text", async () => {
    const player = seat("player", first.id);
    const guest = seat("guest");
    const watcher = connect("watcher");
    internals().spectatorClients.add("watcher");
    for (const sender of [guest, watcher]) {
      await say(sender, TEXT);
      expect(received(sender, CHAT_REFUSAL_CHANNEL)).toEqual([{ reason: "sign_in_required" }]);
    }
    expect(received(player, CHAT_CHANNEL)).toEqual([]);
    await say(guest, EMOTE);
    expect(received(player, CHAT_CHANNEL)).toEqual([{ sender: { kind: "player", seat: 1 }, message: EMOTE }]);
  });

  it("tells a muted player why their text was refused and still delivers emotes", async () => {
    const player = seat("player", first.id);
    const muted = seat("muted", second.id);
    const imposed = await new AccountSanctionStore(accounts).impose({
      accountId: second.id,
      kind: "mute",
      actorId: first.id,
      reason: "Insults",
      days: 1,
    });
    const [sanction] = "sanctions" in imposed ? imposed.sanctions : [];
    await say(muted, TEXT);
    expect(received(muted, CHAT_REFUSAL_CHANNEL)).toEqual([{ reason: "silenced", sanction }]);
    expect(received(player, CHAT_CHANNEL)).toEqual([]);
    expect(received(player, CHAT_REPORT_CHANNEL)).toEqual([]);
    await say(muted, EMOTE);
    expect(received(player, CHAT_CHANNEL)).toHaveLength(1);
  });

  it.each([
    ["the sender", () => ({ accountId: second.id, otherId: first.id })],
    ["the recipient", () => ({ accountId: first.id, otherId: second.id })],
  ])("hides text and emotes when %s blocked the other player", async (_name, pair) => {
    const recipient = seat("recipient", first.id);
    const sender = seat("sender", second.id);
    const watcher = connect("watcher");
    internals().spectatorClients.add("watcher");
    await new BlockStore(accounts).block(pair());
    await say(sender, TEXT);
    await say(sender, EMOTE);
    expect(received(recipient, CHAT_CHANNEL)).toEqual([]);
    expect(received(recipient, CHAT_REPORT_CHANNEL)).toEqual([]);
    expect(received(sender, CHAT_CHANNEL)).toHaveLength(2);
    expect(received(watcher, CHAT_CHANNEL)).toHaveLength(2);
  });

  it("hides a blocked spectator from the player who blocked them only", async () => {
    const blocker = seat("blocker", first.id);
    const other = seat("other");
    const spectator = connect("spectator");
    internals().spectatorClients.add("spectator");
    internals().spectatorIdentities.set("spectator", { id: second.id, displayName: "Second" });
    await new BlockStore(accounts).block({ accountId: first.id, otherId: second.id });
    await say(spectator, TEXT);
    expect(received(blocker, CHAT_CHANNEL)).toEqual([]);
    expect(received(blocker, CHAT_REPORT_CHANNEL)).toEqual([]);
    expect(received(other, CHAT_CHANNEL)).toHaveLength(1);
  });
});
