import type { Migration } from "#api/db/migrator";

export const customImageReferencesIndex: Migration = {
  id: "089-custom-image-references-index",
  up: `CREATE INDEX custom_set_cards_art_idx ON custom_set_cards(art_image_hash);
  CREATE INDEX custom_set_cards_face_idx ON custom_set_cards(face_image_hash);
  CREATE INDEX custom_image_uploads_hash_idx ON custom_image_uploads(hash);`,
};
