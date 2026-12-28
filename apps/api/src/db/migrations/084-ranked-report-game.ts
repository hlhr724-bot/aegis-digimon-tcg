import type { Migration } from "#api/db/migrator";

const STATEMENTS = [
  "ALTER TABLE ranked_pairs ADD COLUMN IF NOT EXISTS match_log_ids jsonb",
  "ALTER TABLE ranked_game_reports ADD COLUMN IF NOT EXISTS game smallint",
];

export const rankedReportGame: Migration = {
  id: "084-ranked-report-game",
  lock: "LOCK TABLE ranked_game_reports, ranked_pairs IN ACCESS EXCLUSIVE MODE NOWAIT",
  up: async (db) => {
    for (const statement of STATEMENTS) {
      await db.query(statement);
    }
  },
};
