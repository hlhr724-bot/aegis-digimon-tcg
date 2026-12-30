import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CustomCardScriptProblem } from "@aegis/shared/customCards/CustomCardScriptProblem";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { getCustomScriptRules, type CustomScriptSet } from "@aegis/shared/customCards/getCustomScriptRules";
import { parseCustomCardFacts } from "@aegis/shared/customCards/parseCustomCardFacts";
import { validateCustomScriptText } from "@aegis/shared/customCards/script/validateCustomScriptText";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { excludePrintedRequirements } from "#api/customCards/excludePrintedRequirements";
import { collectCustomScriptTexts } from "#api/customCards/collectCustomScriptTexts";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { requireAllowedCustomText } from "#api/customCards/requireAllowedCustomText";

type Params = { facts: unknown; script: string | null; set?: CustomScriptSet };
type Review = { facts: CustomCardFacts; compiled: CompiledCard | null; scriptProblems: CustomCardScriptProblem[] };

export function reviewCustomCard({ facts: input, script, set = { keywords: [], cards: [] } }: Params): Review {
  const parsed = parseCustomCardFacts(input);
  if (!parsed.ok) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_FACTS.value, parsed.problems);
  }
  const { facts } = parsed;
  requireAllowedCustomText([
    facts.name,
    facts.creatorName,
    facts.effectText,
    facts.inheritedEffectText,
    facts.securityEffectText,
    facts.optionName,
    facts.optionEffectText,
    facts.linkRequirementText,
    facts.linkEffectText,
    facts.form,
    facts.secondForm,
    ...facts.attributes,
    ...facts.types,
  ]);
  if (script === null) {
    return { facts, compiled: null, scriptProblems: [] };
  }
  const validation = validateCustomScriptText(
    script,
    getCustomScriptRules({ ...set, cards: [...set.cards, { facts }] }),
  );
  if (!validation.isValid) {
    return { facts, compiled: null, scriptProblems: validation.problems };
  }
  requireAllowedCustomText(collectCustomScriptTexts(script));
  return {
    facts,
    compiled: excludePrintedRequirements({ script: validation.script, effectText: facts.effectText }),
    scriptProblems: [],
  };
}
