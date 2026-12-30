export type ScriptTextKind =
  | "prose"
  | "name"
  | "cardId"
  | "binds"
  | "reads"
  | "label"
  | "customKeyword"
  | "customToken";

export interface ScriptNumberRange {
  min: number;
  max: number;
}

export interface ScriptValueShape {
  number?: ScriptNumberRange;
  text?: ScriptTextKind;
  values?: string[];
  booleans?: boolean[];
  nullable?: boolean;
  array?: ScriptNumberRange & { items: ScriptValueShape };
  family?: string;
}

export interface ScriptVariant {
  keys: Record<string, ScriptValueShape>;
  needs?: string[][];
}

export interface ScriptFamily {
  discriminator?: string;
  refinements?: Record<string, string>;
  variants: Record<string, ScriptVariant>;
}

export interface ScriptGrammar {
  builtInReferences: string[];
  families: Record<string, ScriptFamily>;
}
