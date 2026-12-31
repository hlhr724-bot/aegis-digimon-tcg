import { FormatSupport } from "#api/customCards/formats/FormatCheck";
import type { FormatCheck } from "#api/customCards/formats/FormatCheck";

export interface FormatSummary {
  formats: number;
  understood: number;
  withValues: number;
  varied: number;
  variations: number;
  faithful: number;
}

const { EVERY_VALUE, KEEPS_ONE, REPEATS_TOGETHER, OWN_TEXT, NONE } = FormatSupport;

export function summarizeFormats(checks: readonly FormatCheck[]): FormatSummary {
  const count = (...supports: FormatSupport[]) => checks.filter(({ support }) => supports.includes(support)).length;
  const variations = checks.flatMap((check) => check.variations);
  return {
    formats: checks.length,
    understood: checks.length - count(NONE.value),
    withValues: count(EVERY_VALUE.value, KEEPS_ONE.value, REPEATS_TOGETHER.value, OWN_TEXT.value),
    varied: count(EVERY_VALUE.value, KEEPS_ONE.value, REPEATS_TOGETHER.value),
    variations: variations.length,
    faithful: variations.filter(({ isFaithful }) => isFaithful).length,
  };
}
