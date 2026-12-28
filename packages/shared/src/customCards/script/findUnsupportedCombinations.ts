import type { ScriptNode } from "#shared/customCards/script/checkScriptGrammar";
import type { CustomScriptPath, CustomScriptProblem } from "#shared/customCards/script/CustomScriptProblem";
import { CustomScriptProblemCode } from "#shared/customCards/script/CustomScriptProblemCode";
import { isScriptObject } from "#shared/customCards/script/isScriptObject";
import type { ScriptObject, ScriptValue } from "#shared/customCards/script/ScriptValue";

const TURN_END_DURATIONS: ReadonlySet<ScriptValue> = new Set([
  "forTheTurn",
  "untilOpponentTurnEnd",
  "untilYourTurnEnd",
]);

function hasAny({ value, keys }: { value: ScriptObject; keys: string[] }): boolean {
  return keys.some((key) => value[key] !== undefined);
}

function isSelfTarget(target: ScriptValue | undefined): boolean {
  return (
    isScriptObject(target) &&
    (target.isSelf === true || (isScriptObject(target.filter) && target.filter.isSelfRef === true))
  );
}

const CHECKS: Record<string, (action: ScriptObject) => string | undefined> = {
  ModifyDP: (action) => {
    if (action.duration !== "untilOpponentNextTurnEnd") {
      return undefined;
    }
    const target = isScriptObject(action.target) ? action.target : {};
    const hasOneTarget =
      target.count === 1 && !hasAny({ value: target, keys: ["countModifier", "totalDpCap", "totalPlayCostBudget"] });
    return hasOneTarget && !hasAny({ value: action, keys: ["alsoGainKeywords", "continuous"] })
      ? undefined
      : "duration";
  },
  SubTrigger: (action) => {
    if (action.playerScoped !== true) {
      return undefined;
    }
    return action.on === undefined && TURN_END_DURATIONS.has(action.duration ?? null) ? undefined : "playerScoped";
  },
  WaiveColorRequirement: (action) =>
    action.target === undefined || isSelfTarget(action.target) ? undefined : "target",
  PlaceUnder: (action) =>
    action.targetIsPermanent !== true || hasAny({ value: action, keys: ["underFilter", "underSelectionRef"] })
      ? undefined
      : "targetIsPermanent",
  Modal: (action) => {
    const options = Array.isArray(action.options) ? action.options : [];
    const mismatched = ["labels", "optionConditions"].find((key) => {
      const entries = action[key];
      return Array.isArray(entries) && entries.length !== options.length;
    });
    if (mismatched !== undefined) {
      return mismatched;
    }
    return typeof action.choose === "number" && action.choose > options.length ? "choose" : undefined;
  },
};

function isNestedRepeat({ node, nodes }: { node: ScriptNode; nodes: readonly ScriptNode[] }): boolean {
  return (
    node.value.kind === "RepeatPerCount" &&
    nodes.some(
      ({ value, path }) =>
        value.kind === "RepeatPerCount" &&
        path.length < node.path.length &&
        path.every((segment, index) => segment === node.path[index]),
    )
  );
}

export function findUnsupportedCombinations(nodes: readonly ScriptNode[]): CustomScriptProblem[] {
  const actions = nodes.filter(({ familyName }) => familyName === "Action");
  const paths = actions.flatMap((node): CustomScriptPath[] => {
    if (isNestedRepeat({ node, nodes: actions })) {
      return [node.path];
    }
    const key = CHECKS[String(node.value.kind)]?.(node.value);
    return key === undefined ? [] : [[...node.path, key]];
  });
  return paths.map((path) => ({ code: CustomScriptProblemCode.UNSUPPORTED_COMBINATION.value, path }));
}
