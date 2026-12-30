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

const CONTINUOUS_TRIGGERS: ReadonlySet<ScriptValue> = new Set(["Static", "AllTurns", "YourTurn", "OpponentsTurn"]);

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

function findMisplacedKeywords({ familyName, value, path }: ScriptNode): CustomScriptPath[] {
  if (familyName !== "CardEffect" || value.customKeywords === undefined) {
    return [];
  }
  const isPlacedInPlay =
    CONTINUOUS_TRIGGERS.has(value.trigger ?? null) &&
    !["isBreeding", "isFromHand", "isFromTrash", "isSecurity"].some((key) => value[key] === true);
  return isPlacedInPlay ? [] : [[...path, "customKeywords"]];
}

type NestingParams = { node: ScriptNode; nodes: readonly ScriptNode[] };

function isInsideAnother({ node, nodes }: NestingParams): boolean {
  return nodes.some(
    ({ path }) => path.length < node.path.length && path.every((segment, index) => segment === node.path[index]),
  );
}

function isCount({ value }: ScriptNode): boolean {
  return value.per !== undefined;
}

export function findUnsupportedCombinations(nodes: readonly ScriptNode[]): CustomScriptProblem[] {
  const actions = nodes.filter(({ familyName }) => familyName === "Action");
  const repeats = actions.filter(({ value }) => value.kind === "RepeatPerCount");
  const counts = nodes.filter(isCount);
  const nested = [repeats, counts].flatMap((group) => group.filter((node) => isInsideAnother({ node, nodes: group })));
  const mismatched = actions.flatMap(({ value, path }): CustomScriptPath[] => {
    const key = CHECKS[String(value.kind)]?.(value);
    return key === undefined ? [] : [[...path, key]];
  });
  return [...nested.map(({ path }) => path), ...mismatched, ...nodes.flatMap(findMisplacedKeywords)].map((path) => ({
    code: CustomScriptProblemCode.UNSUPPORTED_COMBINATION.value,
    path,
  }));
}
