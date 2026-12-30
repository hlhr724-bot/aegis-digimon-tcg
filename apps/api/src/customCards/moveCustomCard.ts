import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CustomDeckContents } from "@aegis/shared/customCards/CustomDeckContracts";
import { formatCustomDeckEntry } from "@aegis/shared/customCards/formatCustomDeckEntry";
import type { Queryable } from "#api/db/migrator";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

type Params = { database: Queryable; accountId: string; setId: string; from: number; to: number };
type DeckRow = { deck_id: string; main_deck: string[]; egg_deck: string[] };

export async function moveCustomCard({ database, accountId, setId, from, to }: Params): Promise<void> {
  const { rows: sets } = await database.query<{ showcase_decks: CustomDeckContents[]; payload: string | null }>(
    `SELECT s.showcase_decks, b.payload FROM custom_sets s
     LEFT JOIN custom_set_builds b ON b.set_id=s.id AND b.build=s.published_build WHERE s.id=$1`,
    [setId],
  );
  const { showcase_decks: showcaseDecks, payload } = sets[0]!;
  const published = payload === null ? undefined : (JSON.parse(payload) as CustomBuildPayload);
  if (published?.cards.some(({ definition }) => definition.custom.cardNumber === from)) {
    throw new CustomCardsFailure(CustomCardsError.CARD_NUMBER_LOCKED.value);
  }
  const [oldEntry, newEntry] = [from, to].map((cardNumber) => formatCustomDeckEntry(cardNumber));
  const moveEntries = (entries: readonly string[]) => entries.map((entry) => (entry === oldEntry ? newEntry : entry));
  await database.query("UPDATE custom_set_cards SET card_number=$3 WHERE set_id=$1 AND card_number=$2", [
    setId,
    from,
    to,
  ]);
  await database.query("UPDATE custom_sets SET showcase_decks=$2 WHERE id=$1", [
    setId,
    JSON.stringify(
      showcaseDecks.map((deck) => ({
        ...deck,
        mainDeck: moveEntries(deck.mainDeck),
        eggDeck: moveEntries(deck.eggDeck),
      })),
    ),
  ]);
  const { rows: decks } = await database.query<DeckRow>(
    "SELECT deck_id, main_deck, egg_deck FROM custom_decks WHERE account_id=$1 AND set_id=$2",
    [accountId, setId],
  );
  for (const { deck_id: deckId, main_deck: mainDeck, egg_deck: eggDeck } of decks) {
    await database.query("UPDATE custom_decks SET main_deck=$3, egg_deck=$4 WHERE account_id=$1 AND deck_id=$2", [
      accountId,
      deckId,
      JSON.stringify(moveEntries(mainDeck)),
      JSON.stringify(moveEntries(eggDeck)),
    ]);
  }
}
