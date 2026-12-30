import type { EvoCost } from "@aegis/shared/cards/types";
import type { CardColor } from "@aegis/shared/schema/enums";

type Cost = { memoryCost: number; colors: CardColor[] };
export type EvoCostGroup = { level: number; costs: Cost[] };

export function groupEvoCosts(evoCosts: readonly EvoCost[]): EvoCostGroup[] {
  const groups = new Map<number, EvoCostGroup>();
  for (const { color, level, memoryCost } of evoCosts) {
    const group: EvoCostGroup = groups.get(level) ?? { level, costs: [] };
    const cost = group.costs.find((entry) => entry.memoryCost === memoryCost);
    if (!cost) {
      group.costs.push({ memoryCost, colors: [color] });
    } else if (!cost.colors.includes(color)) {
      cost.colors.push(color);
    }
    groups.set(level, group);
  }
  return [...groups.values()];
}
