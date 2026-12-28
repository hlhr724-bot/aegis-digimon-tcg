import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AccountStore } from "#api/accounts/AccountStore";
import { BlockStore } from "#api/blocks/BlockStore";
import { createMemoryPool } from "#api/db/memoryPool.fixture";
import { RED_DECK } from "#api/engine/testDecks";
import { RankedStore } from "#api/ranked/RankedStore";
import { RankedQueueStatus } from "@aegis/shared/ranked/RankedQueueStatus";

const START = Date.UTC(2026, 11, 1);
const MINUTE = 60_000;

let accounts: AccountStore;
let queue: RankedStore;
let players: { accountId: string; deckId: string }[];

beforeEach(async () => {
  accounts = new AccountStore(createMemoryPool());
  queue = new RankedStore(accounts, async ({ pairId }) => `room-${pairId}`);
  players = [];
  for (const name of ["Alpha", "Beta", "Gamma"]) {
    const { id } = await accounts.accountForIdentity("discord", name, name);
    const deck = await accounts.saveDeck(id, { name: "Queue deck", ...RED_DECK });
    players.push({ accountId: id, deckId: deck.id });
  }
});
afterEach(async () => {
  await accounts.close();
});

function joinQueue(seat: number, now: number) {
  return queue.joinQueue({ ...players[seat]!, format: "BT10", slot: "legacy", now });
}

async function playMatch() {
  await joinQueue(0, START);
  const second = await joinQueue(1, START);
  const pairId = second.pairId!;
  const roomId = second.roomId!;
  const first = await queue.pollQueue(players[0]!.accountId, START);
  for (const [seat, view] of [first, second].entries()) {
    const accountId = players[seat]!.accountId;
    await queue.claimSeat({ accountId, pairId, roomId, token: view.token!, now: START });
  }
  expect(await queue.markPlaying(pairId, roomId, START)).toBe(true);
  await queue.voidStartedPair(pairId, roomId);
}

describe("ranked blocks", () => {
  it.each([
    [0, 1],
    [1, 0],
  ])("never pairs players when %i blocked %i, and pairs each with someone else", async (blocker, blocked) => {
    await new BlockStore(accounts).block({
      accountId: players[blocker]!.accountId,
      otherId: players[blocked]!.accountId,
    });
    await joinQueue(0, START);
    expect((await joinQueue(1, START)).status).toBe(RankedQueueStatus.WAITING.value);
    expect((await joinQueue(2, START)).status).toBe(RankedQueueStatus.RESERVED.value);
  });
});

describe("ranked rematch avoidance", () => {
  it("pairs two players alone in the queue again after a short wait", async () => {
    await playMatch();
    const now = START + MINUTE;
    await joinQueue(0, now);
    expect((await joinQueue(1, now)).status).toBe(RankedQueueStatus.WAITING.value);
    expect((await queue.pollQueue(players[0]!.accountId, now + 14_999)).status).toBe(RankedQueueStatus.WAITING.value);
    expect((await queue.pollQueue(players[0]!.accountId, now + 15_000)).status).toBe(RankedQueueStatus.RESERVED.value);
  });

  it("prefers a different opponent even when the last one waited longer", async () => {
    await playMatch();
    const now = START + MINUTE;
    await joinQueue(0, now);
    await joinQueue(1, now + 500);
    const third = await joinQueue(2, now + 1_000);
    expect(third.status).toBe(RankedQueueStatus.RESERVED.value);
    expect((await queue.pollQueue(players[0]!.accountId, now + 1_000)).pairId).toBe(third.pairId);
    expect((await queue.pollQueue(players[1]!.accountId, now + 1_000)).status).toBe(RankedQueueStatus.WAITING.value);
  });

  it("forgets the last opponent after thirty minutes", async () => {
    await playMatch();
    const now = START + 30 * MINUTE;
    await joinQueue(0, now);
    expect((await joinQueue(1, now)).status).toBe(RankedQueueStatus.RESERVED.value);
  });
});
