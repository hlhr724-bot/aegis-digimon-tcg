import type { CardColor } from "@aegis/shared/schema/enums";

type Params = { colors: readonly CardColor[]; optionColors?: readonly CardColor[] };

export function keepOptionColors({ colors, optionColors = [] }: Params): CardColor[] {
  const kept = optionColors.filter((color) => colors.includes(color));
  return kept.length > 0 ? kept : colors.slice(0, 1);
}
