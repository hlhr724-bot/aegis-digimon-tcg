import type { Migration } from "#api/db/migrator";

export const customSetCopies: Migration = {
  id: "090-custom-set-copies",
  up: "ALTER TABLE custom_sets ADD COLUMN allows_copies boolean NOT NULL DEFAULT false",
};
