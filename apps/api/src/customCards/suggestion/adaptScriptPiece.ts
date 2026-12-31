import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import type { LearnedTemplate } from "#api/customCards/suggestion/LearnedTemplate";
import { rewritePiece } from "#api/customCards/suggestion/rewritePiece";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { suggestionLimits } from "#api/customCards/suggestion/suggestionLimits";

type Params = { template: LearnedTemplate; values: readonly ClauseValue[] };
type AdaptedPiece = { piece: ScriptPiece; cardIds: string[] };

export function adaptScriptPiece({ template, values }: Params): AdaptedPiece | undefined {
  const { wordings, bindings } = template;
  const hasNewName = values.some(
    (value, slot) =>
      typeof value === "string" && !wordings.some((known) => hasSameClauseValue(known.values[slot], value)),
  );
  if (hasNewName && wordings.length < suggestionLimits.nameWordingsMin) {
    return undefined;
  }
  if (wordings.some(({ derived }) => derived !== undefined)) {
    return undefined;
  }
  if (bindings === undefined || !values.every((value, slot) => canUseValue({ template, value, slot, values }))) {
    return undefined;
  }
  for (const source of wordings) {
    const piece = rewritePiece({ source, values, bindings });
    if (piece !== undefined) {
      return { piece, cardIds: source.cardIds };
    }
  }
  return undefined;
}

function canUseValue({
  template: { wordings, bindings = [] },
  values,
  value,
  slot,
}: Params & { value: ClauseValue; slot: number }): boolean {
  const seenValues = wordings.map((wording) => wording.values[slot]);
  const isVarying = bindings.some((binding) => binding.slot === slot);
  if (!isVarying || value === 0) {
    return seenValues.some((seen) => hasSameClauseValue(seen, value));
  }
  return values.every(
    (other, otherSlot) =>
      hasSameClauseValue(other, value) ||
      wordings.some((wording) => !hasSameClauseValue(wording.values[otherSlot], wording.values[slot])),
  );
}
