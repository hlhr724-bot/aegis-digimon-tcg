import type { CustomScriptPath } from "#shared/customCards/script/CustomScriptProblem";
import type { ScriptNumberRange, ScriptTextKind } from "#shared/customCards/script/ScriptGrammar";

export interface ReadbackAllowedValues {
  number?: ScriptNumberRange;
  values?: readonly string[];
  booleans?: readonly boolean[];
  text?: { kind: ScriptTextKind; maxLength: number };
}

export interface ReadbackTextSegment {
  type: "text";
  key: string;
  params: Record<string, ReadbackSegment[]>;
}

export interface ReadbackValueSegment {
  type: "value";
  path: CustomScriptPath;
  value: string | number | boolean | null;
  allowed: ReadbackAllowedValues;
  labelKey?: string;
}

export interface ReadbackNameSegment {
  type: "name";
  name: string;
}

export type ReadbackSegment = ReadbackTextSegment | ReadbackValueSegment | ReadbackNameSegment;

export interface CustomScriptActionReadback {
  path: CustomScriptPath;
  kind: string;
  segments: ReadbackSegment[];
}

export interface CustomScriptEffectReadback {
  path: CustomScriptPath;
  trigger: ReadbackSegment[];
  frequency?: ReadbackSegment[];
  optional?: ReadbackSegment[];
  condition?: ReadbackSegment[];
  cost?: ReadbackSegment[];
  details: ReadbackSegment[][];
  actions: CustomScriptActionReadback[];
}

export interface CustomScriptReadback {
  effects: CustomScriptEffectReadback[];
  printedOnly: string[];
  cardDetails: { path: CustomScriptPath; segments: ReadbackSegment[] }[];
}
