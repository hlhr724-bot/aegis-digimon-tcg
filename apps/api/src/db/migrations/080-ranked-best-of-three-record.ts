import type { Migration } from "#api/db/migrator";

const STATEMENTS = [
  "ALTER TABLE ranked_standings ADD COLUMN IF NOT EXISTS bo3_wins integer NOT NULL DEFAULT 0",
  "ALTER TABLE ranked_standings ADD COLUMN IF NOT EXISTS bo3_losses integer NOT NULL DEFAULT 0",
  "ALTER TABLE ranked_standings ADD COLUMN IF NOT EXISTS bo3_draws integer NOT NULL DEFAULT 0",
  "ALTER TABLE player_stats ADD COLUMN IF NOT EXISTS ranked_bo3_wins integer NOT NULL DEFAULT 0",
  "ALTER TABLE player_stats ADD COLUMN IF NOT EXISTS ranked_bo3_losses integer NOT NULL DEFAULT 0",
  "ALTER TABLE player_stats ADD COLUMN IF NOT EXISTS ranked_bo3_draws integer NOT NULL DEFAULT 0",
];

export const rankedBestOfThreeRecord: Migration = {
  id: "080-ranked-best-of-three-record",
  lock: "LOCK TABLE player_stats, ranked_standings IN ACCESS EXCLUSIVE MODE NOWAIT",
  up: async (db) => {
    for (const statement of STATEMENTS) {
      await db.query(statement);
    }
  },
};
