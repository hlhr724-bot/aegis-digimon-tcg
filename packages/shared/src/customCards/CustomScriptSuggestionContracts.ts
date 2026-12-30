import type { ScriptRequirementKey } from "#shared/customCards/ScriptRequirementKey";
import type { ScriptNumberRange } from "#shared/customCards/script/ScriptGrammar";
import type { CustomCardFacts } from "#shared/customCards/CustomCardFacts";
import type { CustomClauseMatch } from "#shared/customCards/CustomClauseMatch";
import type { CustomTextSection } from "#shared/customCards/CustomTextSection";

export type CustomScriptTexts = Pick<
  CustomCardFacts,
  "effectText" | "inheritedEffectText" | "securityEffectText" | "optionEffectText" | "linkEffectText"
>;

export type SuggestCustomScriptRequest = CustomScriptTexts & { isKeywordBody?: boolean };

export interface SimilarOfficialClause {
  text: string;
  cardIds: string[];
  script?: string;
}

export interface SuggestedClause {
  section: CustomTextSection;
  text: string;
  match: CustomClauseMatch;
  effectCount: number;
  requirementCounts?: Partial<Record<ScriptRequirementKey, number>>;
  cardIds: string[];
  similar: SimilarOfficialClause[];
  digivolutionCostRange?: ScriptNumberRange;
}

export interface CustomScriptSuggestion {
  script: string | null;
  clauses: SuggestedClause[];
  isComplete: boolean;
}
