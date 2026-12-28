import type { EvoCost } from "@aegis/shared/cards/types";
import type { CardColor } from "@aegis/shared/schema/enums";

export type EvoCostGroup = Omit<EvoCost, "color"> & { colors: CardColor[] };

export function groupEvoCosts(evoCosts: readonly EvoCost[]): EvoCostGroup[] {
  const groups = new Map<string, EvoCostGroup>();
  for (const { color, level, memoryCost } of evoCosts) {
    const key = `${level}:${memoryCost}`;
    const group = groups.get(key) ?? { level, memoryCost, colors: [] };
    if (!group.colors.includes(color)) {
      group.colors.push(color);
    }
    groups.set(key, group);
  }
  return [...groups.values()];
}
