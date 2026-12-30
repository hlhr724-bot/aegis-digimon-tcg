import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CustomDeck, PutCustomDeckRequest } from "@aegis/shared/customCards/CustomDeckContracts";
import type { AccountStore } from "#api/accounts/AccountStore";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { customSetSharedCondition } from "#api/customCards/customSetSharedCondition";
import { requireAllowedCustomText } from "#api/customCards/requireAllowedCustomText";
import { runCustomCardsTransaction } from "#api/customCards/runCustomCardsTransaction";

type DeckTarget = { accountId: string; deckId: string };
type DeckRow = {
  deck_id: string;
  set_id: string;
  name: string;
  main_deck: string[];
  egg_deck: string[];
  updated_at: string;
};

export class CustomDeckStore {
  constructor(private readonly accounts: AccountStore) {}

  async list(accountId: string): Promise<CustomDeck[]> {
    await this.accounts.ensureReady();
    const { rows } = await this.accounts.pool.query<DeckRow>(
      `SELECT deck_id, set_id, name, main_deck, egg_deck, updated_at FROM custom_decks
       WHERE account_id=$1 ORDER BY updated_at DESC, deck_id`,
      [accountId],
    );
    return rows.map((row) => ({
      deckId: row.deck_id,
      setId: row.set_id,
      name: row.name,
      mainDeck: row.main_deck,
      eggDeck: row.egg_deck,
      updatedAt: Number(row.updated_at),
    }));
  }

  async put({ accountId, deckId, input }: DeckTarget & { input: PutCustomDeckRequest }): Promise<CustomDeck> {
    requireAllowedCustomText([input.name]);
    return runCustomCardsTransaction({
      accounts: this.accounts,
      accountId,
      work: async (database) => {
        const sets = await database.query(
          `SELECT 1 FROM custom_sets s
           WHERE s.id=$3 AND ((s.account_id=$4 AND s.deleted_at IS NULL) OR (${customSetSharedCondition.sql}))`,
          [...customSetSharedCondition.values, input.setId, accountId],
        );
        if (sets.rows.length === 0) {
          throw new CustomCardsFailure(CustomCardsError.SET_NOT_FOUND.value);
        }
        const others = await database.query<{ count: string }>(
          "SELECT count(*) AS count FROM custom_decks WHERE account_id=$1 AND deck_id<>$2",
          [accountId, deckId],
        );
        if (Number(others.rows[0]?.count) >= customCardLimits.decksPerAccount) {
          throw new CustomCardsFailure(CustomCardsError.LIMIT_REACHED.value);
        }
        const deck = { deckId, ...input, updatedAt: Date.now() };
        await database.query(
          `INSERT INTO custom_decks (account_id, deck_id, set_id, name, main_deck, egg_deck, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (account_id, deck_id) DO UPDATE SET set_id=excluded.set_id, name=excluded.name,
             main_deck=excluded.main_deck, egg_deck=excluded.egg_deck, updated_at=excluded.updated_at`,
          [
            accountId,
            deckId,
            deck.setId,
            deck.name,
            JSON.stringify(deck.mainDeck),
            JSON.stringify(deck.eggDeck),
            deck.updatedAt,
          ],
        );
        return deck;
      },
    });
  }

  async delete({ accountId, deckId }: DeckTarget): Promise<void> {
    await this.accounts.ensureReady();
    const deleted = await this.accounts.pool.query("DELETE FROM custom_decks WHERE account_id=$1 AND deck_id=$2", [
      accountId,
      deckId,
    ]);
    if (deleted.rowCount !== 1) {
      throw new CustomCardsFailure(CustomCardsError.DECK_NOT_FOUND.value);
    }
  }
}
