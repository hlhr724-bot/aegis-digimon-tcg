import type { SimilarOfficialClause } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import type { LearnedTemplate } from "#api/customCards/suggestion/LearnedTemplate";
import type { TimingFrame } from "#api/customCards/suggestion/TimingFrame";

export interface IndexedWording extends SimilarOfficialClause {
  wordCount: number;
  labels: string;
}

export interface SuggestionIndex {
  reminders: ReadonlySet<string>;
  officialNames: ReadonlyMap<string, string>;
  templates: ReadonlyMap<string, LearnedTemplate>;
  timingFrames: ReadonlyMap<string, TimingFrame>;
  bodyTemplates: ReadonlyMap<string, LearnedTemplate>;
  sentenceParts: ReadonlyMap<string, LearnedTemplate>;
  wordings: readonly IndexedWording[];
  wordingsByWord: ReadonlyMap<string, readonly number[]>;
}
