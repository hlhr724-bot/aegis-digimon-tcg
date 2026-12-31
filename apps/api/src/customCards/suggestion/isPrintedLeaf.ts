import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import { simplifyName } from "#api/customCards/suggestion/simplifyName";

type Params = { value: ClauseValue; printed: ClauseValue };

export function isPrintedLeaf({ value, printed }: Params): boolean {
  return typeof value === "string" && typeof printed === "string"
    ? simplifyName(value) === simplifyName(printed)
    : hasSameClauseValue(value, printed);
}
