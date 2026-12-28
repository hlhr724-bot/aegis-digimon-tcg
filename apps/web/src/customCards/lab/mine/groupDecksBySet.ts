import type { CustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";

export function groupDecksBySet(decks: readonly CustomDeck[]): Map<string, CustomDeck[]> {
  const groups = new Map<string, CustomDeck[]>();
  for (const deck of decks) {
    groups.set(deck.setId, [...(groups.get(deck.setId) ?? []), deck]);
  }
  return groups;
}
