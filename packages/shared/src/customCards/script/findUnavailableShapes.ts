import type { ScriptNode } from "#shared/customCards/script/checkScriptGrammar";
import type { CustomScriptProblem } from "#shared/customCards/script/CustomScriptProblem";
import { CustomScriptProblemCode } from "#shared/customCards/script/CustomScriptProblemCode";
import { isScriptObject } from "#shared/customCards/script/isScriptObject";
import type { ScriptObject, ScriptValue } from "#shared/customCards/script/ScriptValue";

const PLAYED_CARD_FILTERS = [
  "names",
  "nameOrTrait",
  "traits",
  "kind",
  "kinds",
  "colors",
  "levels",
  "levelComparison",
] as const;

function isCostReduction({ value, event }: { value: ScriptValue; event: string }): boolean {
  return isScriptObject(value) && value.kind === "Replacement" && value.event === event && value.mode === "reduceCost";
}

function hasNestedReduction({ action, event }: { action: ScriptObject; event: string }): boolean {
  return Array.isArray(action.actions) && action.actions.some((value) => isCostReduction({ value, event }));
}

type ActionParams = { action: ScriptObject; trigger: ScriptValue | undefined };

function isOwnPlayCostReduction({ action, trigger }: ActionParams): boolean {
  const event = "wouldBePlayed";
  if (action.kind !== "Replacement" || action.event !== event) {
    return false;
  }
  const filter = isScriptObject(action.sourceFilter) ? action.sourceFilter : {};
  if (PLAYED_CARD_FILTERS.some((key) => filter[key] !== undefined)) {
    return false;
  }
  const isDirect = isCostReduction({ value: action, event });
  if (!isDirect && !hasNestedReduction({ action, event })) {
    return false;
  }
  const isPaidBeforeCost = trigger === "BeforePayCost" && filter.isSelfRef === true && action.cost !== undefined;
  const onlyWidensMaterials = action.amount === 0 && action.additionalEffects !== undefined;
  return !(isDirect && (isPaidBeforeCost || onlyWidensMaterials));
}

function isOwnDigivolutionCostReduction({ action, trigger }: ActionParams): boolean {
  const event = "wouldDigivolve";
  if (action.kind !== "Replacement" || action.event !== event || trigger === "YourTurn") {
    return false;
  }
  const isSelfOnly = isScriptObject(action.sourceFilter) && action.sourceFilter.isSelfRef === true;
  return !isSelfOnly && hasNestedReduction({ action, event });
}

type Params = { script: ScriptObject; nodes: readonly ScriptNode[] };

function getTrigger({ script, node }: { script: ScriptObject; node: ScriptNode }): ScriptValue | undefined {
  const effect = Array.isArray(script.effects) ? script.effects[Number(node.path[1])] : undefined;
  return isScriptObject(effect) ? effect.trigger : undefined;
}

export function findUnavailableShapes({ script, nodes }: Params): CustomScriptProblem[] {
  return nodes
    .filter(({ familyName, value, path }) => {
      if (familyName !== "Action") {
        return false;
      }
      if (value.asDigiXrosMaterial === true) {
        return true;
      }
      const isTopLevel = path.length === 4 && path[0] === "effects" && path[2] === "actions";
      const params = { action: value, trigger: getTrigger({ script, node: { familyName, value, path } }) };
      return isTopLevel && (isOwnPlayCostReduction(params) || isOwnDigivolutionCostReduction(params));
    })
    .map(({ path }) => ({ code: CustomScriptProblemCode.NOT_AVAILABLE.value, path }));
}
