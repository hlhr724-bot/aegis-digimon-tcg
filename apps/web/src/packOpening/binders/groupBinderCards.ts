import { getCardDefinition } from "@aegis/shared/cards/registry";
import { getPackCardRarity } from "@aegis/shared/packOpening/getPackCardRarity";
import type { PackCard } from "@aegis/shared/packOpening/PackCard";
import type { BoosterBinder } from "@/packOpening/binders/BoosterBinder";
import { getPackCardKey } from "@/packOpening/getPackCardKey";

export type BinderCardGroup = { card: PackCard; count: number };

export function groupBinderCards({ cards, setId }: BoosterBinder): BinderCardGroup[] {
  const groups = new Map<string, BinderCardGroup>();
  for (const { cardId, artId } of cards) {
    const definition = getCardDefinition(cardId);
    if (!definition) {
      continue;
    }
    const key = getPackCardKey({ cardId, artId });
    const group = groups.get(key) ?? {
      card: { ...definition, rarity: getPackCardRarity({ card: definition, setId }), artId },
      count: 0,
    };
    group.count += 1;
    groups.set(key, group);
  }
  return [...groups.values()].sort((first, second) =>
    getPackCardKey(first.card).localeCompare(getPackCardKey(second.card), "en", { numeric: true }),
  );
}
