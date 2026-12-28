import type { CustomCardScriptProblem } from "#shared/customCards/CustomCardScriptProblem";
import type { CustomScriptProblemCode } from "#shared/customCards/script/CustomScriptProblemCode";

export type CustomScriptPath = (string | number)[];

export interface CustomScriptExpectation {
  types?: string[];
  values?: (string | boolean)[];
  keys?: string[];
  min?: number;
  max?: number;
}

export interface CustomScriptProblem extends CustomCardScriptProblem {
  code: CustomScriptProblemCode;
  expected?: CustomScriptExpectation;
  column?: number;
}
