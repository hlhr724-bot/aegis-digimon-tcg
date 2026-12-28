import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, expect, it } from "vitest";
import { AccountStore } from "#api/accounts/AccountStore";
import { ReplayCapturer } from "#api/bugs/replayCapture";
import { createMemoryPool } from "#api/db/memoryPool.fixture";
import { RankedReportStore } from "#api/ranked/RankedReportStore";
import type { ReplayRecord } from "#api/replays/inputs/types";
import { RankedQueueStatus } from "@aegis/shared/ranked/RankedQueueStatus";

type PairParams = { bestOf: 1 | 3; matchLogIds?: string[] };

const LAST_ROOM_LOG = "log-of-the-last-room";
const SERIES_LOGS = ["log-of-game-1", "log-of-game-2", "log-of-game-3"];

let accounts: AccountStore;
let reports: RankedReportStore;
let winner: string;
let loser: string;

beforeEach(async () => {
  accounts = new AccountStore(createMemoryPool());
  reports = new RankedReportStore(accounts);
  winner = (await accounts.accountForIdentity("discord", "winner", "Winner")).id;
  loser = (await accounts.accountForIdentity("discord", "loser", "Loser")).id;
  await accounts.pool.query("INSERT INTO ranked_seasons (id,starts_at,ends_at) VALUES (1,0,9999999999999)");
});
afterEach(async () => {
  await accounts.close();
});

async function createLostPair({ bestOf, matchLogIds }: PairParams): Promise<string> {
  const pairId = randomUUID();
  const matchId = randomUUID();
  const now = Date.now();
  await accounts.pool.query(
    "INSERT INTO match_records (id,room_id,mode,player0_account_id,player1_account_id,winner_account_id,reason,finished_at) VALUES ($1,$2,'ranked',$3,$4,$3,'security',$5)",
    [matchId, `room-${pairId}`, winner, loser, now],
  );
  await accounts.pool.query(
    "INSERT INTO ranked_pairs (id,format,slot,status,created_at,heartbeat_at,reservation_expires_at,season_id,result_id,best_of,match_log_id,match_log_ids) VALUES ($1,'BT10','blue',$2,$3,$3,$3,1,$4,$5,$6,$7)",
    [
      pairId,
      RankedQueueStatus.FINISHED.value,
      now,
      matchId,
      bestOf,
      LAST_ROOM_LOG,
      matchLogIds ? JSON.stringify(matchLogIds) : null,
    ],
  );
  for (const [seat, accountId] of [winner, loser].entries()) {
    await accounts.pool.query("INSERT INTO ranked_pair_players (pair_id,account_id,seat) VALUES ($1,$2,$3)", [
      pairId,
      accountId,
      seat,
    ]);
  }
  return pairId;
}

function fileReport(pairId: string, game?: number): Promise<string> {
  return reports.fileReport({ accountId: loser, pairId, description: "Blocker ignored", turn: 4, game });
}

async function readCapturedLog(reportId: string): Promise<string> {
  const requested: string[] = [];
  const capturer = new ReplayCapturer({
    logDir: "unused",
    extract: async (matchId) => {
      requested.push(matchId);
      return { format: "aegis-replay-inputs/1", matchId, seed: 1, inputs: [] } as unknown as ReplayRecord;
    },
  });
  expect(await reports.attachReplay({ reportId, capturer })).toBe(true);
  expect(requested).toHaveLength(1);
  return requested[0]!;
}

it.each([
  [1, "log-of-game-1"],
  [2, "log-of-game-2"],
  [3, "log-of-game-3"],
])("captures the replay of the reported game %i and shows the game to judges", async (game, log) => {
  const pairId = await createLostPair({ bestOf: 3, matchLogIds: SERIES_LOGS });
  expect((await reports.getOverview(loser)).reportable).toMatchObject([{ pairId, gamesPlayed: 3 }]);
  const reportId = await fileReport(pairId, game);
  expect(await readCapturedLog(reportId)).toBe(log);
  expect(await reports.listPending()).toMatchObject([{ id: reportId, game, turn: 4 }]);
});

it("reports the last played game when the player names none", async () => {
  const pairId = await createLostPair({ bestOf: 3, matchLogIds: SERIES_LOGS.slice(0, 2) });
  const reportId = await fileReport(pairId);
  expect(await readCapturedLog(reportId)).toBe("log-of-game-2");
  expect(await reports.listPending()).toMatchObject([{ game: 2 }]);
});

it("refuses a game that was not played and leaves the result reportable", async () => {
  const pairId = await createLostPair({ bestOf: 3, matchLogIds: SERIES_LOGS.slice(0, 2) });
  for (const game of [-1, 0, 3]) {
    await expect(fileReport(pairId, game)).rejects.toThrow("ranked_invalid_report");
  }
  expect((await reports.getOverview(loser)).reportable).toHaveLength(1);
});

it("uses the pair's single match log for a result without a list", async () => {
  const single = await createLostPair({ bestOf: 1 });
  await expect(fileReport(single, 2)).rejects.toThrow("ranked_invalid_report");
  expect(await readCapturedLog(await fileReport(single, 1))).toBe(LAST_ROOM_LOG);

  const olderSeries = await createLostPair({ bestOf: 3 });
  expect((await reports.getOverview(loser)).reportable).toMatchObject([{ pairId: olderSeries, gamesPlayed: 1 }]);
  await expect(fileReport(olderSeries, 1)).rejects.toThrow("ranked_invalid_report");
  const reportId = await fileReport(olderSeries);
  expect(await readCapturedLog(reportId)).toBe(LAST_ROOM_LOG);
  expect((await reports.listPending()).find((report) => report.id === reportId)?.game).toBeNull();
});
