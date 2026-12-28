import type { Pool } from "pg";
import { expect, it } from "vitest";
import { rankedBestOf } from "#api/db/migrations/079-ranked-best-of";
import { rankedBestOfThreeRecord } from "#api/db/migrations/080-ranked-best-of-three-record";
import { rankedReportGame } from "#api/db/migrations/084-ranked-report-game";
import { runMigrations } from "#api/db/migrator";

it.each([
  [rankedBestOf, "LOCK TABLE ranked_pairs, ranked_queue IN ACCESS EXCLUSIVE MODE NOWAIT"],
  [rankedBestOfThreeRecord, "LOCK TABLE player_stats, ranked_standings IN ACCESS EXCLUSIVE MODE NOWAIT"],
  [rankedReportGame, "LOCK TABLE ranked_game_reports, ranked_pairs IN ACCESS EXCLUSIVE MODE NOWAIT"],
])("retries $id until it holds every table, before it alters any", async (migration, lock) => {
  const statements: string[] = [];
  let busy = true;
  const query = async (statement: string) => {
    statements.push(statement);
    if (statement.startsWith("LOCK TABLE") && busy) {
      busy = false;
      throw Object.assign(new Error("could not obtain lock"), { code: "55P03" });
    }
    return { rows: [] };
  };
  const pool = { query, connect: async () => ({ query, release: () => undefined }) } as unknown as Pool;

  await runMigrations(pool, [migration], async () => async () => undefined);

  const transaction = statements.slice(statements.indexOf("BEGIN"));
  expect(transaction.slice(0, 5)).toEqual(["BEGIN", lock, "ROLLBACK", "BEGIN", lock]);
  const alteredTables = transaction.flatMap((statement) => /^ALTER TABLE (\w+)/.exec(statement)?.[1] ?? []);
  expect(new Set(alteredTables)).toEqual(new Set(/^LOCK TABLE (.+) IN/.exec(lock)![1]!.split(", ")));
});
