import { expect, it } from "vitest";
import { createMemoryPool } from "#api/db/memoryPool.fixture";
import { runMigrations } from "#api/db/migrator";
import { migrations } from "#api/db/migrations/index";
import { retiredCustomCardNumbers } from "#api/db/migrations/088-retired-custom-card-numbers";

it("reserves missing card numbers from older versions and decks without retiring active cards", async () => {
  const pool = createMemoryPool();
  const author = "10000000-0000-4000-8000-000000000001";
  try {
    await runMigrations(pool, migrations.slice(0, migrations.indexOf(retiredCustomCardNumbers)));
    await pool.query("INSERT INTO accounts (id,display_name,created_at) VALUES ($1,'Author',1)", [author]);
    await pool.query(
      `INSERT INTO custom_sets (id,account_id,set_code,name,description,showcase_decks,created_at,updated_at)
      VALUES ('K7M4Q2XP',$1,'TST','Test','',$2,1,1)`,
      [author, JSON.stringify([{ mainDeck: ["#003", "#002"], eggDeck: [] }])],
    );
    await pool.query(`INSERT INTO custom_set_cards (set_id,card_number,facts,art_mode,script_problems,updated_at)
      VALUES ('K7M4Q2XP',2,'{}','none','[]',1)`);
    await pool.query(
      `INSERT INTO custom_decks (account_id,deck_id,set_id,name,main_deck,egg_deck,updated_at)
      VALUES ($1,'saved','K7M4Q2XP','Saved',$2,$3,1)`,
      [author, JSON.stringify(["BT1-001", "#003"]), JSON.stringify(["#007"])],
    );
    const cards = [2, 4].map((cardNumber) => ({ definition: { custom: { cardNumber } } }));
    await pool.query(
      `INSERT INTO custom_set_builds (set_id,build,kind,notes,card_count,manual_count,byte_size,colors,content_hash,payload,created_at)
      VALUES ('K7M4Q2XP',1,'published','',2,0,1,'[]','hash',$1,1)`,
      [JSON.stringify({ cards })],
    );
    await runMigrations(pool, migrations);
    const result = await pool.query("SELECT retired_card_numbers FROM custom_sets");
    expect(result.rows).toEqual([{ retired_card_numbers: [3, 4, 7] }]);
  } finally {
    await pool.end();
  }
});
