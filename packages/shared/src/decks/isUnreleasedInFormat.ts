import { isReleasedInAlysion } from "#shared/alysion/isReleasedInAlysion";
import { unreleasedAlysionSets } from "#shared/cards/appOnlySets";
import { isBetaOnlyCard } from "#shared/cards/cardPool";
import type { CardDefinition } from "#shared/cards/types";
import { deckFormatSettings, type DeckFormat } from "#shared/deckFormat";

export function isUnreleasedInFormat(
  card: Readonly<Pick<CardDefinition, "cardId" | "set">>,
  format: DeckFormat,
  asOf: string = new Date().toISOString().slice(0, 10),
): boolean {
  if (deckFormatSettings(format).set !== "alysion") {
    return isBetaOnlyCard(card, asOf);
  }
  return unreleasedAlysionSets.includes(card.set) || (isBetaOnlyCard(card, asOf) && !isReleasedInAlysion(card, asOf));
}
