import { isScriptObject } from "#shared/customCards/script/isScriptObject";
import type { ScriptObject, ScriptValue } from "#shared/customCards/script/ScriptValue";

const EFFECT_KEYS = ["trigger", "actions", "effectKey", "description"];
const WATCHER_KEYS = ["kind", "event", "sourceFilter", "into", "condition", "scaling", "actions", "raw"];
const REDUCTION_KEYS = ["kind", "event", "mode", "amount", "cost", "condition", "scaling", "raw", "optional"];

export function isRunnableDigivolutionCostReducer(effect: ScriptObject): boolean {
  return (
    effect.trigger === "Static" &&
    hasOnlyKeys({ value: effect, keys: EFFECT_KEYS }) &&
    isListOf({ value: effect.actions, isExpected: isRunnableWatcher })
  );
}

function isRunnableWatcher(action: ScriptValue): boolean {
  if (!isScriptObject(action) || action.kind !== "Replacement" || action.event !== "wouldDigivolve") {
    return false;
  }
  const { sourceFilter, into, condition, actions } = action;
  return (
    isScriptObject(into) &&
    into.isSelfRef === true &&
    hasOnlyKeys({ value: into, keys: ["isSelfRef", "zone"] }) &&
    (condition === undefined ||
      (isScriptObject(condition) && condition.kind === "selfDigivolutionStackMatchesFilter")) &&
    !(isScriptObject(sourceFilter) && sourceFilter.isSelfRef === true) &&
    hasOnlyKeys({ value: action, keys: WATCHER_KEYS }) &&
    isListOf({ value: actions, isExpected: isRunnableReduction })
  );
}

function isRunnableReduction(action: ScriptValue): boolean {
  return (
    isScriptObject(action) &&
    action.kind === "Replacement" &&
    action.event === "wouldDigivolve" &&
    action.mode === "reduceCost" &&
    typeof action.amount === "number" &&
    hasOnlyKeys({ value: action, keys: REDUCTION_KEYS })
  );
}

type ListParams = { value: ScriptValue | undefined; isExpected: (item: ScriptValue) => boolean };

function isListOf({ value, isExpected }: ListParams): boolean {
  return Array.isArray(value) && value.length > 0 && value.every(isExpected);
}

function hasOnlyKeys({ value, keys }: { value: ScriptObject; keys: readonly string[] }): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}
