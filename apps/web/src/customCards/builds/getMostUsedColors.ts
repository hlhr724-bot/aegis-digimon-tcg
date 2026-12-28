import { CardColor } from "@aegis/shared/schema/enums";

type Params = { cards: readonly { colors: readonly CardColor[] }[] };

const SHOWN_COLOR_COUNT = 2;

export function getMostUsedColors({ cards }: Params): CardColor[] {
  const counts = new Map<CardColor, number>();
  for (const color of cards.flatMap((card) => card.colors)) {
    if (color !== CardColor.None) {
      counts.set(color, (counts.get(color) ?? 0) + 1);
    }
  }
  return [...counts]
    .sort(([, first], [, second]) => second - first)
    .slice(0, SHOWN_COLOR_COUNT)
    .map(([color]) => color);
}
