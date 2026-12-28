import type {
  CustomScriptSuggestion,
  SuggestedClause,
} from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";

type Params = { clause?: Partial<SuggestedClause>; script?: string | null };

export function createSuggestion({ clause, script = null }: Params): CustomScriptSuggestion {
  return {
    script,
    isComplete: script !== null,
    clauses: [
      {
        section: CustomTextSection.EFFECT.value,
        text: "[On Play] Draw 1.",
        match: CustomClauseMatch.EXACT.value,
        effectCount: script === null ? 0 : 1,
        cardIds: ["ST1-01"],
        similar: [],
        ...clause,
      },
    ],
  };
}
