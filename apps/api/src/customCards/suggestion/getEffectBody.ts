import type { CardEffect } from "@aegis/shared/effects/ir/card";
import { canonicalizeScript } from "#api/customCards/suggestion/canonicalizeScript";
import { displayOnlyKeys } from "#api/customCards/suggestion/displayOnlyKeys";
import { getEffectFrame } from "#api/customCards/suggestion/getEffectFrame";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import type { TimingFrame } from "#api/customCards/suggestion/TimingFrame";

type Params = { frame: TimingFrame; piece: ScriptPiece };

export function getEffectBody({ frame, piece }: Params): CardEffect["actions"] | undefined {
  const [first] = piece.effects;
  const hasOwnFields = piece.effects.some(
    ({ actions, keywords = [] }) => keywords.length > 0 || !isSameScript(actions, first?.actions),
  );
  if (first === undefined || hasOwnFields || !isSameScript(piece.effects.map(getEffectFrame), frame.effects)) {
    return undefined;
  }
  return JSON.parse(JSON.stringify(first.actions), (key: string, value: unknown) =>
    displayOnlyKeys.has(key) ? undefined : value,
  ) as CardEffect["actions"];
}

function isSameScript(first: unknown, second: unknown): boolean {
  return JSON.stringify(canonicalizeScript(first)) === JSON.stringify(canonicalizeScript(second));
}
