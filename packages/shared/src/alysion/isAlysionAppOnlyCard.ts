import { appOnlySets, unreleasedAppOnlyCardIds } from "#shared/cards/appOnlySets";
import type { CardDefinition } from "#shared/cards/types";

const partlyPrintedSets: ReadonlySet<string> = new Set(["BD01", "BD02", "SD01", "SD02"]);

const paperPrintedCardIds: ReadonlySet<string> = new Set([
  "BD01-02",
  "BD01-03",
  "BD01-05",
  "BD01-10",
  "BD02-02",
  "BD02-03",
  "BD02-04",
  "BD02-08",
  "SD01-02",
  "SD01-03",
  "SD01-04",
  "SD02-02",
  "SD02-03",
  "SD02-04",
]);

export function isAlysionAppOnlyCard(card: Readonly<Pick<CardDefinition, "cardId" | "set">>): boolean {
  return (
    appOnlySets.includes(card.set) ||
    unreleasedAppOnlyCardIds.includes(card.cardId) ||
    (partlyPrintedSets.has(card.set) && !paperPrintedCardIds.has(card.cardId))
  );
}
