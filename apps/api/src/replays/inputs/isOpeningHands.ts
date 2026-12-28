import { isOpeningHand } from "@aegis/shared/decks/openingHand/isOpeningHand";
import type { OpeningHands } from "#api/engine/random/OpeningHands";

export function isOpeningHands(value: unknown): value is OpeningHands {
  return Array.isArray(value) && value.length === 2 && value.every((hand) => hand === null || isOpeningHand(hand));
}
