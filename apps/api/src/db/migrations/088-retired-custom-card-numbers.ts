import type { Migration } from "#api/db/migrator";

type Deck = { mainDeck: string[]; eggDeck: string[] };
type Build = { cards: { definition: { custom: { cardNumber: number } } }[] };

export const retiredCustomCardNumbers: Migration = {
  id: "088-retired-custom-card-numbers",
  async up(database) {
    await database.query("ALTER TABLE custom_sets ADD COLUMN retired_card_numbers jsonb NOT NULL DEFAULT '[]'::jsonb");
    const sets = await database.query<{ id: string; showcase_decks: Deck[] }>(
      "SELECT id, showcase_decks FROM custom_sets WHERE deleted_at IS NULL",
    );
    for (const set of sets.rows) {
      const reserved = new Set<number>();
      const decks = await database.query<Deck>(
        'SELECT main_deck AS "mainDeck", egg_deck AS "eggDeck" FROM custom_decks WHERE set_id=$1',
        [set.id],
      );
      for (const deck of [...set.showcase_decks, ...decks.rows]) {
        for (const entry of [...deck.mainDeck, ...deck.eggDeck]) {
          if (/^#\d{3}$/.test(entry)) {
            reserved.add(Number(entry.slice(1)));
          }
        }
      }
      const builds = await database.query<{ payload: string }>(
        "SELECT payload FROM custom_set_builds WHERE set_id=$1",
        [set.id],
      );
      for (const { payload } of builds.rows) {
        const { cards } = JSON.parse(payload) as Build;
        for (const card of cards) {
          reserved.add(card.definition.custom.cardNumber);
        }
      }
      const active = await database.query<{ card_number: number }>(
        "SELECT card_number FROM custom_set_cards WHERE set_id=$1",
        [set.id],
      );
      for (const card of active.rows) {
        reserved.delete(card.card_number);
      }
      if (reserved.size > 0) {
        await database.query("UPDATE custom_sets SET retired_card_numbers=$2 WHERE id=$1", [
          set.id,
          JSON.stringify([...reserved].sort((left, right) => left - right)),
        ]);
      }
    }
  },
};
