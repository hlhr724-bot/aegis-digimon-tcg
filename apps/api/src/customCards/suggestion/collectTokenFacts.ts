import { getTokenFactsKey } from "#api/customCards/suggestion/getTokenFactsKey";
import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";
import { replaceTokenFacts } from "#api/customCards/suggestion/replaceTokenFacts";

export function collectTokenFacts(texts: readonly string[]): Set<string> {
  const keys = new Set<string>();
  for (const text of texts) {
    replaceTokenFacts({
      text: normalizeClauseText(text),
      replace: ({ name, facts }) => {
        keys.add(getTokenFactsKey({ name })).add(getTokenFactsKey({ name, facts }));
        return facts;
      },
    });
  }
  return keys;
}
