import type { CardEffect } from "@aegis/shared/effects/ir/card";
import { adaptScriptPiece } from "#api/customCards/suggestion/adaptScriptPiece";
import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { findExactWording } from "#api/customCards/suggestion/findExactWording";
import type { LearnedTemplate } from "#api/customCards/suggestion/LearnedTemplate";
import { suggestionLimits } from "#api/customCards/suggestion/suggestionLimits";

type Params = { template: LearnedTemplate; values: readonly ClauseValue[] };
export type BodyActions = { actions: CardEffect["actions"]; cardIds: string[] };

export function findBodyActions({ template, values }: Params): BodyActions | undefined {
  const exact = findExactWording({ template, values });
  if (exact !== undefined) {
    const isConfirmed = exact.cardIds.length >= suggestionLimits.bodySourcesMin || template.bindings !== undefined;
    return isConfirmed
      ? { actions: exact.piece.effects.flatMap(({ actions }) => actions), cardIds: exact.cardIds }
      : undefined;
  }
  if (template.wordings.length < suggestionLimits.numberWordingsMin) {
    return undefined;
  }
  const adapted = adaptScriptPiece({ template, values });
  return adapted && { actions: adapted.piece.effects.flatMap(({ actions }) => actions), cardIds: adapted.cardIds };
}
