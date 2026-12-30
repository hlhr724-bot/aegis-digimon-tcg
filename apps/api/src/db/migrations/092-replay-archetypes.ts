import type { Migration } from "#api/db/migrator";

const STATEMENTS = [
  "ALTER TABLE account_replays ADD COLUMN IF NOT EXISTS player0_archetype text",
  "ALTER TABLE account_replays ADD COLUMN IF NOT EXISTS player1_archetype text",
];

export const replayArchetypes: Migration = {
  id: "092-replay-archetypes",
  lock: "LOCK TABLE account_replays IN ACCESS EXCLUSIVE MODE NOWAIT",
  up: async (db) => {
    for (const statement of STATEMENTS) {
      await db.query(statement);
    }
  },
};
