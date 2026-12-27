import type { Migration } from "#api/db/migrator";

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS replay_comments (
     id serial PRIMARY KEY,
     match_id text NOT NULL,
     author_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     frame_index integer NOT NULL CHECK (frame_index BETWEEN 0 AND 19999),
     turn integer NOT NULL CHECK (turn BETWEEN 0 AND 10000),
     body text NOT NULL,
     created_at bigint NOT NULL
   )`,
  "CREATE INDEX IF NOT EXISTS replay_comments_match_idx ON replay_comments(match_id, id)",
];

export const replayComments: Migration = {
  id: "080-replay-comments",
  up: async (db) => {
    for (const statement of STATEMENTS) {
      await db.query(statement);
    }
  },
};
