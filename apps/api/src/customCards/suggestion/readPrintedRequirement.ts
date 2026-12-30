import { readGrantedEvolution } from "#api/customCards/suggestion/readGrantedEvolution";
import { readRequirementLine } from "#api/customCards/suggestion/readRequirementLine";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

export function readPrintedRequirement(text: string): ScriptPiece | undefined {
  return readRequirementLine(text) ?? readGrantedEvolution(text);
}
