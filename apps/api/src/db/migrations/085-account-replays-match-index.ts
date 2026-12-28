import type { Migration } from "#api/db/migrator";

export const accountReplaysMatchIndex: Migration = {
  id: "085-account-replays-match-index",
  up: async (db) => {
    await db.query("CREATE INDEX IF NOT EXISTS account_replays_match ON account_replays(match_id, account_id)");
  },
};
