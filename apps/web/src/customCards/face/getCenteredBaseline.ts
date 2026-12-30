type Params = { centerY: number; size: number };

const CAP_HEIGHT_SHARE = 0.7;

export function getCenteredBaseline({ centerY, size }: Params): number {
  return centerY + (size * CAP_HEIGHT_SHARE) / 2;
}
