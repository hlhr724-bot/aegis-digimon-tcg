import { customKeywordTokenPrefix } from "#shared/customCards/customKeywordTokenPrefix";

export function isCustomKeywordToken(value: string): boolean {
  return value.startsWith(customKeywordTokenPrefix);
}
