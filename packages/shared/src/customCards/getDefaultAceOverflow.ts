import { customCardLimits } from "#shared/customCards/customCardLimits";

const OFFICIAL_LEVEL_OFFSET = 2;
const LEVELLESS_OVERFLOW = 3;

export function getDefaultAceOverflow(level: number | undefined): number {
  if (level === undefined) {
    return LEVELLESS_OVERFLOW;
  }
  const { aceOverflowMin, aceOverflowMax } = customCardLimits;
  return Math.min(aceOverflowMax, Math.max(aceOverflowMin, level - OFFICIAL_LEVEL_OFFSET));
}
