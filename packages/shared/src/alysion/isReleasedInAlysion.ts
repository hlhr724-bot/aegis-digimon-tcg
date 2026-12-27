import { isAlysionCard } from "#shared/alysion/isAlysionCard";
import { appOnlyReleaseDate, unreleasedAlysionSets } from "#shared/cards/appOnlySets";
import type { CardDefinition } from "#shared/cards/types";

export function isReleasedInAlysion(card: Readonly<Pick<CardDefinition, "cardId" | "set">>, asOf: string): boolean {
  return isAlysionCard(card) && !unreleasedAlysionSets.includes(card.set) && appOnlyReleaseDate <= asOf;
}
