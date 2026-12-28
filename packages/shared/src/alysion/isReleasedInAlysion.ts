import { isAlysionCard } from "#shared/alysion/isAlysionCard";
import { appOnlyReleaseDate, unreleasedAlysionSets, unreleasedAppOnlyCardIds } from "#shared/cards/appOnlySets";
import type { CardDefinition } from "#shared/cards/types";

export function isReleasedInAlysion(card: Readonly<Pick<CardDefinition, "cardId" | "set">>, asOf: string): boolean {
  return (
    isAlysionCard(card) &&
    !unreleasedAlysionSets.includes(card.set) &&
    !unreleasedAppOnlyCardIds.includes(card.cardId) &&
    appOnlyReleaseDate <= asOf
  );
}
