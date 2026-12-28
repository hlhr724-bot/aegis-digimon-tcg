import type { StoryCatalogDeck } from "@aegis/shared/story/StoryCatalogDeck";
import { airdramonStoryDeck } from "#api/story/decks/airdramonStoryDeck";
import { digitamamonStoryDeck } from "#api/story/decks/digitamamonStoryDeck";
import { drimogemonGiromonStoryDeck } from "#api/story/decks/drimogemonGiromonStoryDeck";
import { kokatorimonStoryDeck } from "#api/story/decks/kokatorimonStoryDeck";
import { kunemonStoryDeck } from "#api/story/decks/kunemonStoryDeck";
import { meramonStoryDeck } from "#api/story/decks/meramonStoryDeck";
import { meteormonStoryDeck } from "#api/story/decks/meteormonStoryDeck";
import { ninjamonStoryDeck } from "#api/story/decks/ninjamonStoryDeck";
import { ogremonAgumonStoryDeck } from "#api/story/decks/ogremonAgumonStoryDeck";
import { ogremonWaruSeadramonStoryDeck } from "#api/story/decks/ogremonWaruSeadramonStoryDeck";
import { otamamonStoryDeck } from "#api/story/decks/otamamonStoryDeck";
import { piximonStoryDeck } from "#api/story/decks/piximonStoryDeck";
import { seitenGokuumonStoryDeck } from "#api/story/decks/seitenGokuumonStoryDeck";
import { skullGreymonStoryDeck } from "#api/story/decks/skullGreymonStoryDeck";
import { tekkamonStoryDeck } from "#api/story/decks/tekkamonStoryDeck";

export const handBuiltStoryOpponentDecks: ReadonlyMap<string, Pick<StoryCatalogDeck, "main" | "eggs">> = new Map([
  ["bb13", seitenGokuumonStoryDeck],
  ["dw1-003", kunemonStoryDeck],
  ["dw1-005", drimogemonGiromonStoryDeck],
  ["dw1-006", meramonStoryDeck],
  ["dw1-008", meteormonStoryDeck],
  ["dw1-009", ogremonAgumonStoryDeck],
  ["dw1-010", ogremonAgumonStoryDeck],
  ["dw1-012", ogremonWaruSeadramonStoryDeck],
  ["dw1-013", ogremonAgumonStoryDeck],
  ["dw1-014", otamamonStoryDeck],
  ["dw1-015", kokatorimonStoryDeck],
  ["dw1-018", tekkamonStoryDeck],
  ["dw1-019", skullGreymonStoryDeck],
  ["dw1-020", drimogemonGiromonStoryDeck],
  ["dw1-024", airdramonStoryDeck],
  ["dw1-032", piximonStoryDeck],
  ["dw1-036", ninjamonStoryDeck],
  ["dw1-037", digitamamonStoryDeck],
]);
