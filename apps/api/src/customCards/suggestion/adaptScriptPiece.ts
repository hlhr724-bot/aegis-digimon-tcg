import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { displayOnlyKeys } from "#api/customCards/suggestion/displayOnlyKeys";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import type { LearnedTemplate, LearnedWording, SlotBinding } from "#api/customCards/suggestion/LearnedTemplate";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { scriptProseKeys } from "#api/customCards/suggestion/scriptProseKeys";
import { suggestionLimits } from "#api/customCards/suggestion/suggestionLimits";

type Params = { template: LearnedTemplate; values: readonly ClauseValue[] };
type AdaptedPiece = { piece: ScriptPiece; cardIds: string[] };
type RewriteParams = { source: LearnedWording; values: readonly ClauseValue[]; bindings: readonly SlotBinding[] };

export function adaptScriptPiece({ template, values }: Params): AdaptedPiece | undefined {
  const { wordings, bindings } = template;
  const hasNewName = values.some(
    (value, slot) =>
      typeof value === "string" && !wordings.some((known) => hasSameClauseValue(known.values[slot], value)),
  );
  if (hasNewName && wordings.length < suggestionLimits.nameWordingsMin) {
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

function rewritePiece({ source, values, bindings }: RewriteParams): ScriptPiece | undefined {
  let isRewritten = true;
  const bindingByPath = new Map(bindings.map((binding) => [binding.path, binding]));

  function rewrite({ value, key, path }: { value: unknown; key: string; path: string }): unknown {
    if (scriptProseKeys.has(key) && typeof value === "string") {
      const text = rewriteProse({ text: value, oldValues: source.values, values });
      isRewritten &&= text !== undefined;
      return text;
    }
    if (typeof value !== "object" || value === null) {
      const binding = bindingByPath.get(path);
      const replacement = binding && values[binding.slot];
      return typeof replacement === "number" ? replacement * (binding?.sign ?? 1) : (replacement ?? value);
    }
    const children = Object.entries(value)
      .filter(([childKey]) => !displayOnlyKeys.has(childKey))
      .map(([childKey, child]) => [
        childKey,
        rewrite({ value: child, key: Array.isArray(value) ? key : childKey, path: `${path}/${childKey}` }),
      ]);
    return Array.isArray(value) ? children.map(([, child]) => child) : Object.fromEntries(children);
  }

  const piece = rewrite({ value: source.piece, key: "", path: "" }) as ScriptPiece;
  return isRewritten ? piece : undefined;
}

type ProseParams = { text: string; oldValues: readonly ClauseValue[]; values: readonly ClauseValue[] };

function rewriteProse({ text, oldValues, values }: ProseParams): string | undefined {
  const outsideNames = text.replace(/\[[^\]]*\]/g, "").toLowerCase();
  const hasUnmarkedName = oldValues.some(
    (value, slot) =>
      typeof value === "string" &&
      !hasSameClauseValue(value, values[slot]) &&
      outsideNames.includes(value.toLowerCase()),
  );
  let isClear = !hasUnmarkedName;
  const rewritten = text.replace(/\[([^\]]*)\]|\d+/g, (token, name: string | undefined) => {
    const current = name ?? Number(token);
    const replacements = values.filter((_, slot) => hasSameClauseValue(oldValues[slot], current));
    const [replacement] = replacements;
    if (replacement === undefined) {
      return token;
    }
    isClear &&= replacements.every((other) => hasSameClauseValue(other, replacement));
    return typeof replacement === "string" ? `[${replacement}]` : String(replacement);
  });
  return isClear ? rewritten : undefined;
}
