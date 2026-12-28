import type { Migration } from "#api/db/migrator";

const STATEMENTS = [
  "ALTER TABLE replay_notes ADD COLUMN IF NOT EXISTS category text",
  "ALTER TABLE replay_notes ADD COLUMN IF NOT EXISTS title text",
  "ALTER TABLE replay_notes ADD COLUMN IF NOT EXISTS end_frame_index integer CHECK (end_frame_index BETWEEN 1 AND 19999)",
];

export const replayNoteSegments: Migration = {
  id: "081-replay-note-segments",
  up: async (db) => {
    for (const statement of STATEMENTS) {
      await db.query(statement);
    }
  },
};
