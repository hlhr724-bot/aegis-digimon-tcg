import type { CardEffect } from "@aegis/shared/effects/ir/card";
import { canonicalizeScript } from "#api/customCards/suggestion/canonicalizeScript";
import { displayOnlyKeys } from "#api/customCards/suggestion/displayOnlyKeys";
import { getEffectFrame } from "#api/customCards/suggestion/getEffectFrame";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import type { TimingFrame } from "#api/customCards/suggestion/TimingFrame";

const paymentKeys = ["cost", "optional", "abortOnDecline"];

type Params = { frame: TimingFrame; piece: ScriptPiece };

export function getEffectBody({ frame, piece }: Params): CardEffect["actions"] | undefined {
  const [first] = piece.effects;
  const conditions = new Set(
    piece.effects.map(({ condition }) => JSON.stringify(canonicalizeScript(condition ?? null))),
  );
  const hasOwnFields =
    conditions.size > 1 ||
    piece.effects.some(
      (effect) =>
        (effect.keywords ?? []).length > 0 ||
        paymentKeys.some((key) => key in effect) ||
        !isSameScript(effect.actions, first?.actions),
    );
  if (first === undefined || hasOwnFields || !isSameScript(piece.effects.map(getEffectFrame), frame.effects)) {
    return undefined;
  }
  const actions = withCondition(first);
  return (
    actions &&
    (JSON.parse(JSON.stringify(actions), (key: string, value: unknown) =>
      displayOnlyKeys.has(key) ? undefined : value,
    ) as CardEffect["actions"])
  );
}

function withCondition({ actions, condition }: CardEffect): CardEffect["actions"] | undefined {
  const [action, ...others] = actions;
  if (condition === undefined) {
    return actions;
  }
  return action === undefined || others.length > 0 || action.condition !== undefined
    ? undefined
    : [{ ...action, condition }];
}

function isSameScript(first: unknown, second: unknown): boolean {
  return JSON.stringify(canonicalizeScript(first)) === JSON.stringify(canonicalizeScript(second));
}
