import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, expect, it } from "vitest";
import { AccountStore } from "#api/accounts/AccountStore";
import { createMemoryPool } from "#api/db/memoryPool.fixture";
import { RankedCardUsageStore } from "#api/ranked/RankedCardUsageStore";

type DeckParams = {
  accountId: string;
  main: string[];
  archetype?: string;
  season?: number;
  voided?: boolean;
  finishedAt?: number;
};

let accounts: AccountStore;
let players: string[];

beforeEach(async () => {
  accounts = new AccountStore(createMemoryPool());
  players = [];
  for (let index = 0; index < 11; index += 1) {
    players.push((await accounts.accountForIdentity("email", `player${index}@example.test`, `Player ${index}`)).id);
  }
  await accounts.pool.query(
    "INSERT INTO ranked_seasons(id,starts_at,ends_at) VALUES(1,0,9999999999999),(2,0,9999999999999)",
  );
});
afterEach(async () => {
  await accounts.close();
});

async function insertDeck({
  accountId,
  main,
  archetype = "greymon",
  season = 1,
  voided = false,
  finishedAt = 1000,
}: DeckParams) {
  const matchId = randomUUID();
  const opponentId = players.find((id) => id !== accountId);
  await accounts.pool.query(
    "INSERT INTO match_records(id,room_id,mode,player0_account_id,player1_account_id,winner_account_id,reason,finished_at) VALUES($1,$2,'ranked',$3,$4,$3,'security',$5)",
    [matchId, randomUUID(), accountId, opponentId, finishedAt],
  );
  await accounts.pool.query(
    "INSERT INTO ranked_pairs(id,format,slot,status,created_at,reservation_expires_at,heartbeat_at,season_id,result_id,voided_at) VALUES($1,'standard','test','finished',0,0,0,$2,$3,$4)",
    [randomUUID(), season, matchId, voided ? 999 : null],
  );
  await accounts.pool.query(
    "INSERT INTO competitive_match_facts(match_id,account_id,opponent_account_id,origin,format,region,archetype,opponent_archetype,classifier_version,result,finished_at) VALUES($1,$2,$3,'ranked','standard','europe',$4,'unknown',1,'win',$5)",
    [matchId, accountId, opponentId, archetype, finishedAt],
  );
  await accounts.pool.query(
    "INSERT INTO match_deck_snapshots(match_id,account_id,snapshot_id,deck_name,main_deck,egg_deck,result) VALUES($1,$2,$3,'Deck',$4,$5,'win')",
    [matchId, accountId, matchId, JSON.stringify(main), JSON.stringify(["BT1-001"])],
  );
}

function getUsage(archetype = "greymon") {
  return new RankedCardUsageStore(accounts).getCardUsage({ archetype, format: "standard", seasonId: 1 });
}

it("counts each player once with their latest deck", async () => {
  for (const [index, accountId] of players.slice(0, 10).entries()) {
    await insertDeck({ accountId, main: ["BT1-010", "BT1-010", index < 5 ? "BT1-011" : "BT1-012"] });
  }
  await insertDeck({ accountId: players[0]!, main: ["BT1-010", "BT1-012"], finishedAt: 2000 });
  expect(await getUsage()).toEqual([
    { cardId: "BT1-001", usage: 1 },
    { cardId: "BT1-010", usage: 1 },
    { cardId: "BT1-012", usage: 0.6 },
    { cardId: "BT1-011", usage: 0.4 },
  ]);
});

it("hides cards that fewer than three players use", async () => {
  for (const [index, accountId] of players.slice(0, 10).entries()) {
    await insertDeck({ accountId, main: ["BT1-010", index < 2 ? "BT1-011" : "BT1-012"] });
  }
  expect((await getUsage()).map((card) => card.cardId)).toEqual(["BT1-001", "BT1-010", "BT1-012"]);
});

it("returns nothing below ten players, however many games they play", async () => {
  for (const accountId of players.slice(0, 9)) {
    await insertDeck({ accountId, main: ["BT1-010"] });
    await insertDeck({ accountId, main: ["BT1-010"], finishedAt: 2000 });
  }
  await insertDeck({ accountId: players[9]!, main: ["BT1-010"], season: 2 });
  await insertDeck({ accountId: players[9]!, main: ["BT1-010"], voided: true });
  await insertDeck({ accountId: players[10]!, main: ["BT1-010"], archetype: "garurumon" });
  expect(await getUsage()).toEqual([]);
});

it("returns nothing for unidentified decks", async () => {
  for (const accountId of players) {
    await insertDeck({ accountId, main: ["BT1-010"], archetype: "unknown" });
  }
  expect(await getUsage("unknown")).toEqual([]);
});
