import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import type { DerivedRules } from "#api/customCards/suggestion/DerivedRules";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

export interface ClauseObservation {
  cardId: string;
  values: readonly ClauseValue[];
  piece: ScriptPiece;
  derived?: DerivedRules;
}

export interface LearnedWording {
  values: readonly ClauseValue[];
  piece: ScriptPiece;
  derived?: DerivedRules;
  cardIds: string[];
}

export interface SlotBinding {
  path: string;
  slot: number;
  sign: 1 | -1;
}

export interface LearnedTemplate {
  wordings: LearnedWording[];
  contested?: LearnedWording[];
  bindings: SlotBinding[] | undefined;
  isRecolored?: boolean;
}
