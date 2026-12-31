import { isScriptObject } from "#shared/customCards/script/isScriptObject";
import type { ScriptObject, ScriptValue } from "#shared/customCards/script/ScriptValue";

const EFFECT_KEYS: ReadonlySet<string> = new Set(["trigger", "actions", "effectKey", "description"]);
const REDUCTION_KEYS = ["kind", "event", "mode", "amount", "sourceFilter", "raw", "effectTextPart"];
const PAID_REDUCTION_KEYS: ReadonlySet<string> = new Set([
  ...REDUCTION_KEYS,
  "cost",
  "optional",
  "abortOnDecline",
  "amountFromPaidCost",
  "additionalEffects",
]);
const FREE_REDUCTION_KEYS: ReadonlySet<string> = new Set([...REDUCTION_KEYS, "condition", "scaling", "whileInHand"]);
const PAYABLE_COST_KINDS: ReadonlySet<ScriptValue | undefined> = new Set([
  "suspend",
  "unsuspend",
  "return",
  "trash",
  "deleteOwn",
  "trashBottomFaceDownUnderTamer",
]);

export function isRunnablePlayCostReducer(effect: ScriptObject): boolean {
  return (
    effect.trigger === "Static" &&
    hasOnlyKeys({ value: effect, keys: EFFECT_KEYS }) &&
    Array.isArray(effect.actions) &&
    effect.actions.length > 0 &&
    effect.actions.every(isRunnableReduction)
  );
}

function isRunnableReduction(action: ScriptValue): boolean {
  if (
    !isScriptObject(action) ||
    action.kind !== "Replacement" ||
    action.event !== "wouldBePlayed" ||
    action.mode !== "reduceCost" ||
    typeof action.amount !== "number" ||
    !isSelfFilter(action.sourceFilter)
  ) {
    return false;
  }
  if (action.cost !== undefined) {
    return (
      isScriptObject(action.cost) &&
      (PAYABLE_COST_KINDS.has(action.cost.kind) || isPlacementPerCard({ action, cost: action.cost })) &&
      (action.additionalEffects === undefined || onlyOpensTrashForDigiXros(action.additionalEffects)) &&
      action.optional !== false &&
      hasOnlyKeys({ value: action, keys: PAID_REDUCTION_KEYS })
    );
  }
  return (
    (action.condition !== undefined || action.scaling !== undefined) &&
    hasOnlyKeys({ value: action, keys: FREE_REDUCTION_KEYS })
  );
}

function isPlacementPerCard({ action, cost }: { action: ScriptObject; cost: ScriptObject }): boolean {
  const isUnderThisCard = cost.host === "self" || (isScriptObject(cost.underFilter) && isSelfFilter(cost.underFilter));
  return cost.kind === "place" && action.amountFromPaidCost === true && isUnderThisCard;
}

function onlyOpensTrashForDigiXros(extras: ScriptValue): boolean {
  return (
    Array.isArray(extras) &&
    extras.every((extra) => isScriptObject(extra) && extra.kind === "AllowDigiXrosMaterialsFromTrash")
  );
}

function isSelfFilter(filter: ScriptValue | undefined): boolean {
  return isScriptObject(filter) && filter.isSelfRef === true && Object.keys(filter).length === 1;
}

function hasOnlyKeys({ value, keys }: { value: ScriptObject; keys: ReadonlySet<string> }): boolean {
  return Object.keys(value).every((key) => keys.has(key));
}
