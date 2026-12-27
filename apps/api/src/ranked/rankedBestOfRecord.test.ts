import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AccountStore } from "#api/accounts/AccountStore";
import { createMemoryPool } from "#api/db/memoryPool.fixture";
import { RED_DECK } from "#api/engine/testDecks";
import { calculateElo } from "#api/ranked/calculateElo";
import { buildRankedStanding, type RankedStandingRow } from "#api/ranked/buildRankedStanding";
import { getRankedSeasonBestOf } from "#api/ranked/getRankedSeasonBestOf";
import { RankedStore } from "#api/ranked/RankedStore";
import type { MatchBestOf } from "@aegis/shared/matchFormat";

type PlayParams = { bestOf: MatchBestOf; now: number; winner?: number };

const SEASON_ONE = Date.UTC(2026, 10, 20);
const SEASON_TWO = Date.UTC(2027, 0, 2);

let accounts: AccountStore;
let queue: RankedStore;
let players: string[];
let decks: string[];

beforeEach(async () => {
  accounts = new AccountStore(createMemoryPool());
  queue = new RankedStore(accounts, async () => `room-${randomUUID()}`);
  players = [];
  decks = [];
  for (const name of ["Record Alice", "Record Bob"]) {
    const player = await accounts.accountForIdentity("discord", name, name);
    players.push(player.id);
    decks.push((await accounts.saveDeck(player.id, { name: "Record deck", ...RED_DECK })).id);
  }
});
afterEach(async () => {
  await accounts.close();
});

async function playPair({ bestOf, now, winner }: PlayParams): Promise<string> {
  await queue.joinQueue({
    accountId: players[0]!,
    deckId: decks[0]!,
    format: "BT10",
    slot: "blue",
    bestOf,
    now: now - 15_000,
  });
  const second = await queue.joinQueue({
    accountId: players[1]!,
    deckId: decks[1]!,
    format: "BT10",
    slot: "blue",
    bestOf,
    now,
  });
  const first = await queue.pollQueue(players[0]!, now);
  const pairId = second.pairId!;
  const roomId = second.roomId!;
  await queue.claimSeat({ accountId: players[0]!, pairId, roomId, token: first.token!, now });
  await queue.claimSeat({ accountId: players[1]!, pairId, roomId, token: second.token!, now });
  expect(await queue.markPlaying(pairId, roomId, now)).toBe(true);
  await accounts.recordMatch({
    roomId,
    rankedPairId: pairId,
    format: "BT10",
    mode: "ranked",
    playerAccountIds: [players[0]!, players[1]!],
    winnerAccountId: winner === undefined ? undefined : players[winner],
    reason: "security",
  });
  return pairId;
}

async function getStanding(seasonId: number, seat: number) {
  const row = (
    await accounts.pool.query<RankedStandingRow>(
      "SELECT s.*,a.display_name,NULL AS position FROM ranked_standings s JOIN accounts a ON a.id=s.account_id WHERE s.season_id=$1 AND s.format='BT10' AND s.account_id=$2",
      [seasonId, players[seat]],
    )
  ).rows[0]!;
  return buildRankedStanding({ row, bestOf: getRankedSeasonBestOf({ seasonId }) });
}

describe("ranked record by best-of", () => {
  it("splits a season record into best of 1 and best of 3 next to the total", async () => {
    await playPair({ bestOf: 1, now: SEASON_TWO, winner: 0 });
    await playPair({ bestOf: 3, now: SEASON_TWO, winner: 1 });
    await playPair({ bestOf: 3, now: SEASON_TWO });

    expect(await getStanding(2, 0)).toMatchObject({
      wins: 1,
      losses: 1,
      draws: 1,
      games: 3,
      bestOfRecords: [
        { bestOf: 1, wins: 1, losses: 0, draws: 0 },
        { bestOf: 3, wins: 0, losses: 1, draws: 1 },
      ],
    });
    expect(await getStanding(2, 1)).toMatchObject({
      wins: 1,
      losses: 1,
      draws: 1,
      bestOfRecords: [
        { bestOf: 1, wins: 0, losses: 1, draws: 0 },
        { bestOf: 3, wins: 1, losses: 0, draws: 1 },
      ],
    });
  });

  it("keeps one rating per format and gives a series the weight of a single game", async () => {
    await playPair({ bestOf: 1, now: SEASON_TWO, winner: 0 });
    const seriesPairId = await playPair({ bestOf: 3, now: SEASON_TWO, winner: 0 });

    const seats = (
      await accounts.pool.query<{ rating_before: number; rating_after: number }>(
        "SELECT rating_before,rating_after FROM ranked_pair_players WHERE pair_id=$1 ORDER BY seat",
        [seriesPairId],
      )
    ).rows;
    expect(seats.map((seat) => seat.rating_before)).toEqual([1016, 984]);
    expect(seats[0]!.rating_after).toBe(calculateElo({ rating: 1016, opponentRating: 984, score: 1 }));
    expect(seats[1]!.rating_after).toBe(calculateElo({ rating: 984, opponentRating: 1016, score: 0 }));
    expect((await accounts.pool.query("SELECT 1 FROM ranked_ratings WHERE format='BT10'")).rowCount).toBe(2);
    expect((await accounts.pool.query("SELECT 1 FROM ranked_standings WHERE season_id=2")).rowCount).toBe(2);
  });

  it("shows no split in a season that offers only best of 1", async () => {
    await playPair({ bestOf: 1, now: SEASON_ONE, winner: 0 });

    const standing = await getStanding(1, 0);
    expect(standing).toMatchObject({ wins: 1, losses: 0, draws: 0 });
    expect(standing.bestOfRecords).toBeUndefined();
  });

  it("counts best-of-three results in the lifetime ranked record", async () => {
    await playPair({ bestOf: 1, now: SEASON_ONE, winner: 0 });
    await playPair({ bestOf: 3, now: SEASON_TWO, winner: 0 });
    await playPair({ bestOf: 3, now: SEASON_TWO });

    expect(await accounts.playerStats(players[0]!)).toMatchObject({
      rankedWins: 2,
      rankedDraws: 1,
      rankedBestOfThreeWins: 1,
      rankedBestOfThreeLosses: 0,
      rankedBestOfThreeDraws: 1,
    });
    expect(await accounts.playerStats(players[1]!)).toMatchObject({
      rankedLosses: 2,
      rankedBestOfThreeLosses: 1,
      rankedBestOfThreeDraws: 1,
    });
  });
});
