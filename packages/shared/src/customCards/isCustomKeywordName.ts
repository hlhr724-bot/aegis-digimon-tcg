import { customCardLimits } from "#shared/customCards/customCardLimits";
import { customKeywordNamePattern } from "#shared/customCards/customKeywordNamePattern";
import { normalizeCustomKeywordName } from "#shared/customCards/normalizeCustomKeywordName";
import { KEYWORDS } from "#shared/effects/ir/keywords";

const officialNames = KEYWORDS.map(normalizeCustomKeywordName);

export function isCustomKeywordName(name: string): boolean {
  const normalized = normalizeCustomKeywordName(name);
  return (
    name.length <= customCardLimits.keywordNameMaxLength &&
    customKeywordNamePattern.test(name) &&
    !officialNames.some((officialName) => normalized.startsWith(officialName))
  );
}
