const MIN_TOUCH_CARD_WIDTH = 44;

type Params = { width: number; factor: number };

export function getScaledCardWidth({ width, factor }: Params): number {
  return Math.max(Math.min(width, MIN_TOUCH_CARD_WIDTH), Math.round(width * factor));
}
