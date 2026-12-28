import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

type Params = { values: readonly ClauseValue[]; officialNames: SuggestionIndex["officialNames"] };

export function getOfficialValues({ values, officialNames }: Params): ClauseValue[] {
  return values.map((value) => (typeof value === "string" ? (officialNames.get(value.toLowerCase()) ?? value) : value));
}
