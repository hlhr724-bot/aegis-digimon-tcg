import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountStore } from "#api/accounts/AccountStore";
import { createMemoryPool } from "#api/db/memoryPool.fixture";
import { RED_DECK } from "#api/engine/testDecks";
import { RankedStore } from "#api/ranked/RankedStore";
import type { MatchBestOf } from "@aegis/shared/matchFormat";
import { RankedQueueStatus } from "@aegis/shared/ranked/RankedQueueStatus";

let accounts: AccountStore;
let queue: RankedStore;
const createRoom = vi.fn<(params: { pairId: string; format: string; bestOf: MatchBestOf }) => Promise<string>>(
  async () => "reserved-room",
);

beforeEach(() => {
  createRoom.mockClear();
  accounts = new AccountStore(createMemoryPool());
  queue = new RankedStore(accounts, createRoom);
});
afterEach(async () => {
  await accounts.close();
});

async function joinQueue(name: string, bestOf?: MatchBestOf) {
  const player = await accounts.accountForIdentity("discord", name, name);
  const deck = await accounts.saveDeck(player.id, { name: "Queue deck", ...RED_DECK });
  const view = await queue.joinQueue({ accountId: player.id, deckId: deck.id, format: "BT10", slot: "legacy", bestOf });
  return { player, view };
}

describe("ranked best-of queue", () => {
  it("pairs only players who chose the same best-of", async () => {
    const single = await joinQueue("Best of one");
    const series = await joinQueue("Best of three", 3);

    expect(single.view).toMatchObject({ status: RankedQueueStatus.WAITING.value, bestOf: 1 });
    expect(series.view).toMatchObject({ status: RankedQueueStatus.WAITING.value, bestOf: 3 });
    expect((await queue.pollQueue(single.player.id)).status).toBe(RankedQueueStatus.WAITING.value);
    expect(createRoom).not.toHaveBeenCalled();

    const opponent = await joinQueue("Second best of three", 3);

    expect(opponent.view).toMatchObject({ status: RankedQueueStatus.RESERVED.value, bestOf: 3 });
    expect(createRoom).toHaveBeenCalledExactlyOnceWith({ pairId: opponent.view.pairId, format: "BT10", bestOf: 3 });
    expect((await queue.pollQueue(series.player.id)).pairId).toBe(opponent.view.pairId);
    expect((await queue.pollQueue(single.player.id)).status).toBe(RankedQueueStatus.WAITING.value);
    const pair = await accounts.pool.query<{ best_of: number }>("SELECT best_of FROM ranked_pairs WHERE id=$1", [
      opponent.view.pairId,
    ]);
    expect(pair.rows[0]?.best_of).toBe(3);
  });

  it("opens a single game for players who did not ask for a series", async () => {
    await joinQueue("First single");
    const opponent = await joinQueue("Second single");

    expect(opponent.view.status).toBe(RankedQueueStatus.RESERVED.value);
    expect(createRoom).toHaveBeenCalledExactlyOnceWith({ pairId: opponent.view.pairId, format: "BT10", bestOf: 1 });
  });
});
