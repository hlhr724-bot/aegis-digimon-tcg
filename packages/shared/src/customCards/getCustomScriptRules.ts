import type { CustomKeyword } from "#shared/customCards/CustomKeywordContracts";
import type { CustomSetCard } from "#shared/customCards/CustomSetContracts";
import type { CustomScriptRules } from "#shared/customCards/script/CustomScriptRules";

export interface CustomScriptSet {
  keywords: readonly Pick<CustomKeyword, "name">[];
  cards: readonly Pick<CustomSetCard, "facts">[];
}

export function getCustomScriptRules({ keywords, cards }: CustomScriptSet): CustomScriptRules {
  return {
    keywordNames: keywords.map(({ name }) => name),
    tokenNames: cards.flatMap(({ facts }) => (facts.isToken ? [facts.name] : [])),
  };
}
