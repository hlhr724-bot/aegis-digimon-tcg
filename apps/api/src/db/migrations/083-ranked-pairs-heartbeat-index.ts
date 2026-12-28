import type { Migration } from "#api/db/migrator";

export const rankedPairsHeartbeatIndex: Migration = {
  id: "083-ranked-pairs-heartbeat-index",
  up: async (db) => {
    await db.query("CREATE INDEX IF NOT EXISTS ranked_pairs_heartbeat_idx ON ranked_pairs(heartbeat_at)");
  },
};
