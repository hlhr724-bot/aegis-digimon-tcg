import express from "express";
import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountStore, type AuthSession } from "#api/accounts/AccountStore";
import { createMemoryPool } from "#api/db/memoryPool.fixture";
import { playableBotDeck } from "#api/engine/botDeck";
import { installRankedRoutes } from "#api/ranked/installRankedRoutes";
import { RankedSeasonStore } from "#api/ranked/RankedSeasonStore";
import { RankedStore } from "#api/ranked/RankedStore";
import { allCards } from "@aegis/shared/cards/registry";
import { formatCardViolation, type DeckFormat } from "@aegis/shared/deckFormat";
import { getRankedTier } from "@aegis/shared/ranked/getRankedTier";
import { RankedQueueStatus } from "@aegis/shared/ranked/RankedQueueStatus";

type GameParams = { format: DeckFormat; winner: number };

const SEASON_ONE = Date.UTC(2026, 10, 20);
const SEASON_TWO = Date.UTC(2027, 0, 2);
const PAUPER_DECK = playableBotDeck(undefined, "pauper");
const RARE_CARD = allCards().find(
  (card) => card.rarity === "R" && !formatCardViolation(card.cardId, "standard") && card.maxCountInDeck !== 0,
)!;
const RARE_DECK = { ...PAUPER_DECK, mainDeck: [RARE_CARD.cardId, ...PAUPER_DECK.mainDeck.slice(1)] };

let accounts: AccountStore;
let queue: RankedStore;
let players: string[];
let decks: string[];
const createRoom = vi.fn<(params: { pairId: string; format: string }) => Promise<string>>(
  async () => `room-${randomUUID()}`,
);

beforeEach(async () => {
  createRoom.mockClear();
  accounts = new AccountStore(createMemoryPool());
  queue = new RankedStore(accounts, createRoom);
  players = [];
  decks = [];
  for (const name of ["Format Alice", "Format Bob", "Format Carol"]) {
    const player = await accounts.accountForIdentity("discord", name, name);
    players.push(player.id);
    decks.push((await accounts.saveDeck(player.id, { name: "Pauper deck", ...PAUPER_DECK })).id);
  }
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await accounts.close();
});

function joinQueue(seat: number, format: DeckFormat, now = SEASON_TWO) {
  return queue.joinQueue({
    accountId: players[seat]!,
    deckId: decks[seat]!,
    format,
    slot: "blue",
    now,
  });
}

async function playGame({ format, winner }: GameParams): Promise<void> {
  await joinQueue(0, format, SEASON_TWO - 15_000);
  const second = await joinQueue(1, format);
  const first = await queue.pollQueue(players[0]!, SEASON_TWO);
  const pairId = second.pairId!;
  const roomId = second.roomId!;
  await queue.claimSeat({ accountId: players[0]!, pairId, roomId, token: first.token!, now: SEASON_TWO });
  await queue.claimSeat({ accountId: players[1]!, pairId, roomId, token: second.token!, now: SEASON_TWO });
  expect(await queue.markPlaying(pairId, roomId, SEASON_TWO)).toBe(true);
  await accounts.recordMatch({
    roomId,
    rankedPairId: pairId,
    format,
    mode: "ranked",
    playerAccountIds: [players[0]!, players[1]!],
    winnerAccountId: players[winner],
    reason: "security",
  });
}

describe("ranked season with Standard and Pauper", () => {
  it("accepts a Pauper-legal deck and refuses a deck with a Rare card in the Pauper queue", async () => {
    const rareDeckId = (await accounts.saveDeck(players[0]!, { name: "Rare deck", ...RARE_DECK })).id;

    expect(await joinQueue(0, "pauper")).toMatchObject({ status: RankedQueueStatus.WAITING.value, format: "pauper" });
    await queue.cancelQueue(players[0]!, SEASON_TWO);
    await expect(
      queue.joinQueue({ accountId: players[0]!, deckId: rareDeckId, format: "pauper", slot: "blue", now: SEASON_TWO }),
    ).rejects.toThrow("ranked_invalid_deck");
    expect((await accounts.pool.query("SELECT 1 FROM ranked_queue")).rowCount).toBe(0);
  });

  it("pairs players only within the same format", async () => {
    const standard = await joinQueue(0, "standard");
    const pauper = await joinQueue(1, "pauper");

    expect(standard.status).toBe(RankedQueueStatus.WAITING.value);
    expect(pauper.status).toBe(RankedQueueStatus.WAITING.value);
    expect(createRoom).not.toHaveBeenCalled();

    const opponent = await joinQueue(2, "pauper");

    expect(opponent).toMatchObject({ status: RankedQueueStatus.RESERVED.value, format: "pauper" });
    expect(createRoom).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ pairId: opponent.pairId, format: "pauper" }),
    );
    expect((await queue.pollQueue(players[1]!, SEASON_TWO)).pairId).toBe(opponent.pairId);
    expect((await queue.pollQueue(players[0]!, SEASON_TWO)).status).toBe(RankedQueueStatus.WAITING.value);
  });

  it("keeps one rating and one season record per format", async () => {
    await playGame({ format: "standard", winner: 0 });
    await playGame({ format: "pauper", winner: 1 });

    const ratings = await accounts.pool.query(
      "SELECT format,rating FROM ranked_ratings WHERE account_id=$1 ORDER BY format",
      [players[0]],
    );
    expect(ratings.rows).toEqual([
      { format: "pauper", rating: 984 },
      { format: "standard", rating: 1016 },
    ]);
    const standings = await accounts.pool.query(
      "SELECT format,rating,wins,losses FROM ranked_standings WHERE season_id=2 AND account_id=$1 ORDER BY format",
      [players[1]],
    );
    expect(standings.rows).toEqual([
      { format: "pauper", rating: 1016, wins: 1, losses: 0 },
      { format: "standard", rating: 984, wins: 0, losses: 1 },
    ]);
  });

  it("grants one season reward and Discord tier per player from the best format", async () => {
    await accounts.pool.query("INSERT INTO ranked_seasons (id,starts_at,ends_at) VALUES (2,0,1000)");
    for (const [format, peak] of [
      ["standard", 1250],
      ["pauper", 1650],
    ] as const) {
      await accounts.pool.query(
        "INSERT INTO ranked_standings (season_id,account_id,format,region,rating,peak_rating,wins) VALUES (2,$1,$2,'south_america',$3,$3,12)",
        [players[0], format, peak],
      );
    }
    await accounts.pool.query("INSERT INTO ranked_discord (account_id,opted_in,updated_at) VALUES ($1,true,0)", [
      players[0],
    ]);

    await new RankedSeasonStore(accounts).finalizeSeasons(2_000);

    expect((await accounts.pool.query("SELECT account_id,tier FROM ranked_rewards WHERE season_id=2")).rows).toEqual([
      { account_id: players[0], tier: getRankedTier(1650) },
    ]);
    expect(getRankedTier(1650)).not.toBe(getRankedTier(1250));
    expect((await accounts.pool.query("SELECT desired_tier FROM ranked_discord")).rows).toEqual([
      { desired_tier: getRankedTier(1650) },
    ]);
  });
});

describe("ranked queue route with Standard and Pauper", () => {
  let server: Server;
  let base: string;
  let session: AuthSession;

  beforeEach(async () => {
    vi.stubEnv("AEGIS_RANKED_ENABLED", "true");
    const app = express();
    app.use(express.json());
    installRankedRoutes({ app, accounts, session: async () => session, queue });
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("test server address missing");
    }
    base = `http://127.0.0.1:${address.port}`;
    const account = await accounts.accountForIdentity("discord", "Format Alice", "Format Alice");
    session = { id: "session", expiresAt: Number.MAX_SAFE_INTEGER, account };
  });
  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  function enterQueue(deckId: string, format: DeckFormat) {
    return fetch(`${base}/ranked/queue`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deckId, format }),
    });
  }

  it("opens the Pauper queue in season two and keeps it closed in season one", async () => {
    vi.spyOn(Date, "now").mockReturnValue(SEASON_ONE);
    const early = await enterQueue(decks[0]!, "pauper");
    expect(early.status).toBe(400);
    expect(await early.json()).toEqual({ error: "ranked_invalid_queue" });

    vi.spyOn(Date, "now").mockReturnValue(SEASON_TWO);
    expect(await (await fetch(`${base}/ranked/config`)).json()).toMatchObject({ formats: ["standard", "pauper"] });
    const response = await enterQueue(decks[0]!, "pauper");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "waiting", format: "pauper" });
  });

  it("refuses a deck with a Rare card in the Pauper queue and accepts it in Standard", async () => {
    vi.spyOn(Date, "now").mockReturnValue(SEASON_TWO);
    const rareDeckId = (await accounts.saveDeck(players[0]!, { name: "Rare deck", ...RARE_DECK })).id;

    const refused = await enterQueue(rareDeckId, "pauper");
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({ error: "ranked_invalid_deck" });
    expect((await enterQueue(rareDeckId, "standard")).status).toBe(200);
  });
});
