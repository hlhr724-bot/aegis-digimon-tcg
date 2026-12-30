import type { Migration } from "#api/db/migrator";

export const customSetIcon: Migration = {
  id: "091-custom-set-icon",
  up: `ALTER TABLE custom_sets ADD COLUMN icon_image_hash text REFERENCES custom_images(hash);
  CREATE INDEX custom_sets_icon_idx ON custom_sets(icon_image_hash);`,
};
