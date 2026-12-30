import type { CustomScriptProblem } from "#shared/customCards/script/CustomScriptProblem";
import type { CompiledCard } from "#shared/effects/ir/card";

export interface InvalidCustomScript {
  isValid: false;
  problems: CustomScriptProblem[];
}

export type CustomScriptValidation = { isValid: true; script: CompiledCard } | InvalidCustomScript;

export type CustomScriptTextValidation = { isValid: true; script: CompiledCard; text: string } | InvalidCustomScript;
