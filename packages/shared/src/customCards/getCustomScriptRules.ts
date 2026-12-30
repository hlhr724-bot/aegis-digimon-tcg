import type { OwnCustomSet } from "#shared/customCards/CustomSetContracts";
import type { CustomScriptRules } from "#shared/customCards/script/CustomScriptRules";

export function getCustomScriptRules({ keywords }: Pick<OwnCustomSet, "keywords">): CustomScriptRules {
  return { keywordNames: keywords.map(({ name }) => name) };
}
