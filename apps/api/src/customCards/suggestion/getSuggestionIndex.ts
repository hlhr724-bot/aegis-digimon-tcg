import { buildSuggestionIndex } from "#api/customCards/suggestion/buildSuggestionIndex";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

let index: Promise<SuggestionIndex> | undefined;

export function getSuggestionIndex(): Promise<SuggestionIndex> {
  index ??= buildSuggestionIndex().catch((error: unknown) => {
    index = undefined;
    throw error;
  });
  return index;
}
