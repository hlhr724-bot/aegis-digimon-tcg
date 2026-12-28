import type { DigivolutionRequirement } from "@aegis/shared/effects/ir/requirements/digivolve";

export type MaterialReference = {
  match: "nameExact" | "name" | "trait" | "traitContains" | "text" | "keyword" | "keywordInText";
  tokens: string[];
};

export interface PrintedMaterial {
  count?: number;
  kind?: "Digimon" | "Tamer";
  colors?: DigivolutionRequirement["colors"];
  level?: { op: "eq" | "lte" | "gte"; value: number };
  dpMax?: number;
  references?: MaterialReference[];
  excludedTraits?: string[];
  different?: "names" | "levels" | "colors" | "card numbers";
}
