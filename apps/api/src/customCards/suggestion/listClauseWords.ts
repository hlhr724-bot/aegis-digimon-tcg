import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";

export function listClauseWords(text: string): Set<string> {
  return new Set(
    normalizeClauseText(text)
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu),
  );
}
