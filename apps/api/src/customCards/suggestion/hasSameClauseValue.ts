import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";

export function hasSameClauseValue(first: ClauseValue | undefined, second: ClauseValue | undefined): boolean {
  return String(first).toLowerCase() === String(second).toLowerCase() && typeof first === typeof second;
}
