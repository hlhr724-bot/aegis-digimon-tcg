import type { Migration } from "#api/db/migrator";

const STATEMENTS = [
  "ALTER TABLE ranked_queue ADD COLUMN IF NOT EXISTS best_of integer NOT NULL DEFAULT 1",
  "ALTER TABLE ranked_pairs ADD COLUMN IF NOT EXISTS best_of integer NOT NULL DEFAULT 1",
];

export const rankedBestOf: Migration = {
  id: "079-ranked-best-of",
  lock: "LOCK TABLE ranked_pairs, ranked_queue IN ACCESS EXCLUSIVE MODE NOWAIT",
  up: async (db) => {
    for (const statement of STATEMENTS) {
      await db.query(statement);
    }
  },
};
