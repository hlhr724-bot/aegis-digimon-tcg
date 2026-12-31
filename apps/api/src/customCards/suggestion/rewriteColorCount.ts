import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { listColorCountSlots } from "#api/customCards/suggestion/listColorCountSlots";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

type Params = {
  piece: ScriptPiece;
  contexts: readonly (readonly string[])[];
  values: readonly ClauseValue[];
};

const severalColors = 2;

export function rewriteColorCount({ piece, contexts, values }: Params): ScriptPiece | undefined {
  const [first, ...others] = listColorCountSlots({ piece, contexts });
  const count = first && values[first.slot];
  if (first === undefined || others.some(({ slot }) => values[slot] !== count)) {
    return first === undefined ? piece : undefined;
  }
  return count === severalColors
    ? piece
    : (JSON.parse(
        JSON.stringify(piece).replaceAll('"multicolor":true', `"${first.key}":${JSON.stringify(count)}`),
      ) as ScriptPiece);
}
