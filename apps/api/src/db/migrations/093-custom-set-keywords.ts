import type { Migration } from "#api/db/migrator";

export const customSetKeywords: Migration = {
  id: "093-custom-set-keywords",
  lock: "LOCK TABLE custom_sets IN ACCESS EXCLUSIVE MODE NOWAIT",
  up: async (db) => {
    await db.query("ALTER TABLE custom_sets ADD COLUMN IF NOT EXISTS keywords jsonb NOT NULL DEFAULT '[]'::jsonb");
  },
};
