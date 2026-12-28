import type { Migration } from "#api/db/migrator";

export const customCards: Migration = {
  id: "079-custom-cards",
  up: `CREATE TABLE custom_images (
    hash text PRIMARY KEY,
    content_type text NOT NULL,
    bytes bytea NOT NULL,
    byte_size integer NOT NULL,
    width integer NOT NULL,
    height integer NOT NULL,
    created_at bigint NOT NULL
  );
  CREATE TABLE custom_image_uploads (
    account_id uuid NOT NULL REFERENCES accounts(id),
    hash text NOT NULL REFERENCES custom_images(hash),
    created_at bigint NOT NULL,
    PRIMARY KEY(account_id, hash)
  );
  CREATE TABLE custom_sets (
    id text PRIMARY KEY,
    account_id uuid NOT NULL REFERENCES accounts(id),
    set_code text NOT NULL,
    name text NOT NULL,
    description text NOT NULL,
    cover_image_hash text REFERENCES custom_images(hash),
    showcase_decks jsonb NOT NULL DEFAULT '[]'::jsonb,
    visibility text NOT NULL DEFAULT 'draft',
    listing_status text NOT NULL DEFAULT 'none',
    listing_note text,
    listing_requested_at bigint,
    listed_at bigint,
    moderation_state text NOT NULL DEFAULT 'ok',
    moderation_note text,
    published_build integer,
    last_played_at bigint,
    created_at bigint NOT NULL,
    updated_at bigint NOT NULL,
    deleted_at bigint
  );
  CREATE INDEX custom_sets_account_idx ON custom_sets(account_id);
  CREATE INDEX custom_sets_listed_idx ON custom_sets(visibility, listed_at);
  CREATE INDEX custom_sets_cover_idx ON custom_sets(cover_image_hash);
  CREATE TABLE custom_set_cards (
    set_id text NOT NULL REFERENCES custom_sets(id),
    card_number integer NOT NULL,
    facts jsonb NOT NULL,
    art_mode text NOT NULL,
    art_image_hash text REFERENCES custom_images(hash),
    face_image_hash text REFERENCES custom_images(hash),
    script text,
    script_problems text NOT NULL,
    updated_at bigint NOT NULL,
    PRIMARY KEY(set_id, card_number)
  );
  CREATE TABLE custom_set_builds (
    set_id text NOT NULL REFERENCES custom_sets(id),
    build integer NOT NULL,
    kind text NOT NULL,
    version integer,
    notes text NOT NULL,
    card_count integer NOT NULL,
    manual_count integer NOT NULL,
    byte_size integer NOT NULL,
    colors jsonb NOT NULL,
    content_hash text NOT NULL,
    payload text NOT NULL,
    created_at bigint NOT NULL,
    PRIMARY KEY(set_id, build),
    UNIQUE(set_id, version)
  );
  CREATE TABLE custom_published_images (
    hash text NOT NULL REFERENCES custom_images(hash),
    set_id text NOT NULL REFERENCES custom_sets(id),
    PRIMARY KEY(hash, set_id)
  );
  CREATE TABLE custom_set_library (
    account_id uuid NOT NULL REFERENCES accounts(id),
    set_id text NOT NULL REFERENCES custom_sets(id),
    build integer NOT NULL,
    added_at bigint NOT NULL,
    PRIMARY KEY(account_id, set_id)
  );
  CREATE TABLE custom_decks (
    account_id uuid NOT NULL REFERENCES accounts(id),
    deck_id text NOT NULL,
    set_id text NOT NULL REFERENCES custom_sets(id),
    name text NOT NULL,
    main_deck jsonb NOT NULL,
    egg_deck jsonb NOT NULL,
    updated_at bigint NOT NULL,
    PRIMARY KEY(account_id, deck_id)
  );
  CREATE TABLE custom_set_reports (
    id serial PRIMARY KEY,
    set_id text NOT NULL REFERENCES custom_sets(id),
    reporter_account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
    reason text NOT NULL,
    details text,
    build integer NOT NULL,
    card_number integer,
    created_at bigint NOT NULL,
    resolved_at bigint,
    resolution text,
    resolved_by_account_id uuid REFERENCES accounts(id) ON DELETE SET NULL
  );
  CREATE INDEX custom_set_reports_open_idx ON custom_set_reports(set_id, resolved_at);`,
};
