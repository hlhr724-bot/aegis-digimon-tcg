import type { SimilarOfficialClause } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import type { LearnedTemplate } from "#api/customCards/suggestion/LearnedTemplate";

export interface IndexedWording extends SimilarOfficialClause {
  wordCount: number;
}

export interface SuggestionIndex {
  reminders: ReadonlySet<string>;
  officialNames: ReadonlyMap<string, string>;
  templates: ReadonlyMap<string, LearnedTemplate>;
  wordings: readonly IndexedWording[];
  wordingsByWord: ReadonlyMap<string, readonly number[]>;
}
