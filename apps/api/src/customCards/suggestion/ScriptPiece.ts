import type { CardEffect } from "@aegis/shared/effects/ir/card";
import type { DigivolutionRequirement } from "@aegis/shared/effects/ir/requirements/digivolve";

export interface ScriptPiece {
  effects: CardEffect[];
  digivolutionRequirement?: DigivolutionRequirement[];
}
