import type { CardFilter } from "@/screens/cardFilters";

export function countActiveFilters(filter: CardFilter): number {
  const choices = [
    filter.colors,
    filter.kinds,
    filter.levels,
    filter.costs,
    filter.digivolutionCosts,
    filter.rarities,
    filter.keywords,
  ];
  const isActive = [filter.traitQuery.trim() !== "", filter.set !== "", filter.textOnly];
  return choices.flat().length + isActive.filter(Boolean).length;
}
