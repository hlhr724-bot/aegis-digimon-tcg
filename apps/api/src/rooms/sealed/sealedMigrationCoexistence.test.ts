import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { expect, it } from "vitest";
import { migrations } from "#api/db/migrations/index";
import { runMigrations } from "#api/db/migrator";

const connectionString = process.env.SEALED_TEST_DATABASE_URL;
if (connectionString !== undefined && connectionString !== "postgres://postgres@127.0.0.1:55439/aegis_sealed_test") {
  throw new Error("Sealed migration tests require isolated loopback Postgres 55439");
}

const forumIds = ["061-replay-featured-deck-icons", "062-feedback-forum", "063-replay-frame-limit"];
const upstreamIds = [
  "064-feedback-report-replay-files",
  "065-tournament-game-replays",
  "066-feedback-withdrawn-status",
];
const developIds = [
  "067-deck-side-deck",
  "068-incident-eligible-drops",
  "069-void-outage-results",
  "070-match-abandon-cooldowns",
  "071-deck-folder",
  "072-community-deck-comments",
  "073-personal-matchup-index",
];
const sealedIds = ["074-private-sealed", "075-private-sealed-results", "076-sealed-tournaments"];
const laterIds = [
  "077-public-profile-customization",
  "078-feedback-replay-playback",
  "079-ranked-best-of",
  "080-ranked-best-of-three-record",
  "081-replay-note-segments",
  "082-replay-comments",
  "083-ranked-pairs-heartbeat-index",
  "084-ranked-report-game",
  "085-account-replays-match-index",
  "086-account-sanctions",
  "087-custom-cards",
  "088-retired-custom-card-numbers",
  "089-custom-image-references-index",
  "090-custom-set-copies",
  "091-custom-set-icon",
  "092-replay-archetypes",
  "093-custom-set-keywords",
];

it("appends canonical sealed migrations after the complete upstream registry", () => {
  expect(migrations.slice(-37).map((migration) => migration.id)).toEqual([
    "057-deck-matchup-results",
    "058-optional-ranked-region",
    "059-competitive-archetypes",
    "060-tournament-beta-cards",
    ...forumIds,
    ...upstreamIds,
    ...developIds,
    ...sealedIds,
    ...laterIds,
  ]);
  const ids = migrations.map((migration) => migration.id);
  expect(new Set(ids).size).toBe(migrations.length);
  expect(ids).toEqual([...ids].sort());
});

for (const through of [null, "056", "057", "060", "063", "066", "073"]) {
  const upgrade = through !== null;
  it(`applies canonical sealed migrations on ${upgrade ? `an upstream ${through} upgrade` : "a fresh installation"}`, async ({
    skip,
  }) => {
    if (!connectionString) {
      skip();
    }
    const schema = `sealed_migrations_${randomUUID().replaceAll("-", "")}`;
    const admin = new Pool({ connectionString });
    const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
    try {
      await admin.query(`CREATE SCHEMA ${schema}`);
      const existing = migrations.filter((migration) => migration.id.slice(0, 3) <= (through ?? "057"));
      if (upgrade) {
        expect(await runMigrations(pool, existing)).toEqual(existing.map((migration) => migration.id));
        await pool.query("INSERT INTO accounts (id, display_name, created_at) VALUES ($1, 'Retained', 1)", [
          "00000000-0000-0000-0000-0000000000aa",
        ]);
        await pool.query(
          "INSERT INTO tournaments (id, name, block, status, starts_at, max_players, created_by, created_at) VALUES ($1, 'Retained tournament', 'BT4', 'registration', 1, 8, $2, 1)",
          ["00000000-0000-0000-0000-0000000000bb", "00000000-0000-0000-0000-0000000000aa"],
        );
      }
      if (through === "060" || through === "063" || through === "066" || through === "073") {
        await pool.query("UPDATE tournaments SET allow_beta_cards=true");
      }
      const ledger = upgrade ? (await pool.query("SELECT * FROM schema_migrations ORDER BY id")).rows : [];
      let expectedApplied = migrations.map((migration) => migration.id);
      if (through === "056" || through === "057") {
        expectedApplied = [
          ...(through === "056" ? ["057-deck-matchup-results"] : []),
          "058-optional-ranked-region",
          "059-competitive-archetypes",
          "060-tournament-beta-cards",
          ...forumIds,
          ...upstreamIds,
          ...developIds,
          ...sealedIds,
          ...laterIds,
        ];
      } else if (through === "060") {
        expectedApplied = [...forumIds, ...upstreamIds, ...developIds, ...sealedIds, ...laterIds];
      } else if (through === "063") {
        expectedApplied = [...upstreamIds, ...developIds, ...sealedIds, ...laterIds];
      } else if (through === "066") {
        expectedApplied = [...developIds, ...sealedIds, ...laterIds];
      } else if (through === "073") {
        expectedApplied = [...sealedIds, ...laterIds];
      }
      expect(await runMigrations(pool, migrations)).toEqual(expectedApplied);
      expect((await pool.query("SELECT id FROM schema_migrations ORDER BY id")).rows.map((row) => row.id)).toEqual(
        migrations.map((migration) => migration.id),
      );
      if (upgrade) {
        expect(
          (
            await pool.query("SELECT * FROM schema_migrations WHERE id=ANY($1::text[]) ORDER BY id", [
              existing.map((migration) => migration.id),
            ])
          ).rows,
        ).toEqual(ledger);
      }
      expect((await pool.query("SELECT allow_beta_cards FROM tournaments")).rows).toEqual(
        upgrade
          ? [{ allow_beta_cards: through === "060" || through === "063" || through === "066" || through === "073" }]
          : [],
      );
      expect(await runMigrations(pool, migrations)).toEqual([]);
      expect((await pool.query("SELECT count(*) FROM private_sealed_results")).rows[0].count).toBe("0");
      expect((await pool.query("SELECT name FROM tournaments")).rows).toEqual(
        upgrade ? [{ name: "Retained tournament" }] : [],
      );
      await pool.query(
        "INSERT INTO private_sealed_series (id,code,host_hash,request_id,state) VALUES ($1,'retained','hash',$2,'{}')",
        [randomUUID(), randomUUID()],
      );
      expect(await runMigrations(pool, migrations)).toEqual([]);
      expect((await pool.query("SELECT code,state FROM private_sealed_series")).rows).toEqual([
        { code: "retained", state: {} },
      ]);
      const tables = await pool.query(
        "SELECT tablename FROM pg_tables WHERE schemaname=$1 AND tablename IN ('tournament_sealed_pools','tournament_sealed_decks','private_sealed_series','private_sealed_room_grants','private_sealed_results') ORDER BY tablename",
        [schema],
      );
      expect(tables.rows.map((row) => row.tablename)).toEqual([
        "private_sealed_results",
        "private_sealed_room_grants",
        "private_sealed_series",
        "tournament_sealed_decks",
        "tournament_sealed_pools",
      ]);
    } finally {
      await pool.end();
      await admin.query(`DROP SCHEMA ${schema} CASCADE`);
      await admin.end();
    }
  });
}
