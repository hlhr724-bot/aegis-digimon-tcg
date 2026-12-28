import type { CustomPlayMode } from "#shared/customCards/CustomPlayMode";
import type { DeckLegality } from "#shared/decks/legality";

export type CustomDeckEntry = string;

export interface CustomDeckContents {
  name: string;
  mainDeck: CustomDeckEntry[];
  eggDeck: CustomDeckEntry[];
}

export interface CustomShowcaseDeck extends CustomDeckContents {
  deckId: string;
}

export interface CustomDeck extends CustomDeckContents {
  deckId: string;
  setId: string;
  updatedAt: number;
}

export interface PutCustomDeckRequest extends CustomDeckContents {
  setId: string;
}

export interface CustomDecksResponse {
  decks: CustomDeck[];
}

export interface ResolvedCustomDeck {
  mainDeck: string[];
  eggDeck: string[];
  missingCardNumbers: number[];
}

export interface CustomDeckStatus {
  counts: { official: number; scripted: number; manual: number };
  legality: DeckLegality;
  misplacedCards: string[];
  missingCardNumbers: number[];
  playModes: CustomPlayMode[];
}
