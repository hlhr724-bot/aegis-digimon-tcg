import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

export interface ClauseObservation {
  cardId: string;
  values: readonly ClauseValue[];
  piece: ScriptPiece;
}

export interface LearnedWording {
  values: readonly ClauseValue[];
  piece: ScriptPiece;
  cardIds: string[];
}

export interface SlotBinding {
  path: string;
  slot: number;
  sign: 1 | -1;
}

export interface LearnedTemplate {
  wordings: LearnedWording[];
  bindings: SlotBinding[] | undefined;
}
