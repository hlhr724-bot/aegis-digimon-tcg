import type { ScriptNode } from "#shared/customCards/script/checkScriptGrammar";
import type { CustomScriptProblem } from "#shared/customCards/script/CustomScriptProblem";
import { CustomScriptProblemCode } from "#shared/customCards/script/CustomScriptProblemCode";
import { isRunnableDigivolutionCostReducer } from "#shared/customCards/script/isRunnableDigivolutionCostReducer";
import { isRunnablePlayCostReducer } from "#shared/customCards/script/isRunnablePlayCostReducer";
import { isScriptObject } from "#shared/customCards/script/isScriptObject";
import { officialScriptGrammar } from "#shared/customCards/script/officialScriptGrammar";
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

const SEAT_FILTERS = ["controller", "controllerDefault"];
const SOURCE_FILTERS = [...SEAT_FILTERS, "isSelfRef", "excludeSelf"];
const FILTERS_READ_BY_EVENT = new Map([
  ["whenHandTrashed", SOURCE_FILTERS],
  ["whenTrashedFromHand", [...SOURCE_FILTERS, "nameOrTrait"]],
  ["whenTrashedFromDeck", SOURCE_FILTERS],
  ["onDiscardLibrary", SOURCE_FILTERS],
  ["whenCardTrashedFromSecurity", SOURCE_FILTERS],
  ["whenSecurityRemoved", SOURCE_FILTERS],
  ["whenDigimonReturnsToHand", SOURCE_FILTERS],
  ["whenHatch", SOURCE_FILTERS],
  ["onDigivolutionCardReturnToDeckBottom", [...SOURCE_FILTERS, "nameOrTrait"]],
]);
const PLAY_RESTRICTION_FILTERS = [...SEAT_FILTERS, "kind", "dpAtMost", "allowTokens", "zone"];
const TRIGGERS_BY_ZONE_FLAG = new Map<string, ScriptValue[]>([
  ["isFromHand", ["Main", "Counter"]],
  ["isFromTrash", ["Main", "YourTurn", "AllTurns", "EndOfYourTurn", "Trash"]],
]);
const COUNTED_ZONES_BY_UNIT = new Map<ScriptValue | undefined, ScriptValue[]>([
  ["colors", ["battleArea", "trash", "digivolutionCards"]],
  ["distinctNames", ["battleArea"]],
]);

function hasOtherKeys({ value, keys }: { value: ScriptValue | undefined; keys: readonly string[] }): boolean {
  return isScriptObject(value) && Object.keys(value).some((key) => !keys.includes(key));
}

function isKindOnlyDigimon(kind: ScriptValue | undefined): boolean {
  return Array.isArray(kind) && kind.length === 1 && kind[0] === "Digimon";
}

function hasIgnoredEventFilter({ kind, event, sourceFilter }: ScriptObject): boolean {
  const keys = kind === "SubTrigger" && typeof event === "string" ? FILTERS_READ_BY_EVENT.get(event) : undefined;
  if (keys === undefined || !isScriptObject(sourceFilter)) {
    return false;
  }
  const isPrintedKind = event === "whenDigimonReturnsToHand" && isKindOnlyDigimon(sourceFilter.kind);
  return hasOtherKeys({ value: sourceFilter, keys: isPrintedKind ? [...keys, "kind"] : keys });
}

function isUnsetCount({ countSource, countFilter, countScaling }: ScriptObject): boolean {
  return (
    typeof countSource === "string" &&
    officialScriptGrammar.builtInReferences.includes(countSource) &&
    countFilter === undefined &&
    countScaling === undefined
  );
}

function isInertAction(action: ScriptObject): boolean {
  return (
    hasIgnoredEventFilter(action) ||
    (action.kind === "RepeatPerCount" && isUnsetCount(action)) ||
    (action.kind === "RestrictPlay" && hasOtherKeys({ value: action.filter, keys: PLAY_RESTRICTION_FILTERS }))
  );
}

function isInertScaling(scaling: ScriptObject): boolean {
  if (scaling.unit === "namedCount") {
    return isUnsetCount(scaling);
  }
  const countedZones = COUNTED_ZONES_BY_UNIT.get(scaling.unit);
  const zone = isScriptObject(scaling.filter) ? scaling.filter.zone : undefined;
  if (countedZones === undefined || zone === undefined) {
    return false;
  }
  return [zone].flat().some((value) => !countedZones.includes(value));
}

function hasUnreadZoneTiming(effect: ScriptObject): boolean {
  const { trigger } = effect;
  return (
    trigger !== undefined &&
    [...TRIGGERS_BY_ZONE_FLAG].some(([flag, triggers]) => effect[flag] === true && !triggers.includes(trigger))
  );
}

function isCostReduction({ value, event }: { value: ScriptValue; event: string }): boolean {
  return isScriptObject(value) && value.kind === "Replacement" && value.event === event && value.mode === "reduceCost";
}

function hasNestedReduction({ action, event }: { action: ScriptObject; event: string }): boolean {
  return Array.isArray(action.actions) && action.actions.some((value) => isCostReduction({ value, event }));
}

type ActionParams = { action: ScriptObject; effect: ScriptObject | undefined };

function isOwnPlayCostReduction({ action, effect }: ActionParams): boolean {
  const event = "wouldBePlayed";
  if (action.kind !== "Replacement" || action.event !== event || (effect && isRunnablePlayCostReducer(effect))) {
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
  const isPaidBeforeCost =
    effect?.trigger === "BeforePayCost" && filter.isSelfRef === true && action.cost !== undefined;
  const onlyWidensMaterials = action.amount === 0 && action.additionalEffects !== undefined;
  return !(isDirect && (isPaidBeforeCost || onlyWidensMaterials));
}

function isOwnDigivolutionCostReduction({ action, effect }: ActionParams): boolean {
  const event = "wouldDigivolve";
  if (
    action.kind !== "Replacement" ||
    action.event !== event ||
    effect?.trigger === "YourTurn" ||
    (effect && isRunnableDigivolutionCostReducer(effect))
  ) {
    return false;
  }
  const isSelfOnly = isScriptObject(action.sourceFilter) && action.sourceFilter.isSelfRef === true;
  return !isSelfOnly && hasNestedReduction({ action, event });
}

type Params = { script: ScriptObject; nodes: readonly ScriptNode[] };

function getEffect({ script, node }: { script: ScriptObject; node: ScriptNode }): ScriptObject | undefined {
  const effect = Array.isArray(script.effects) ? script.effects[Number(node.path[1])] : undefined;
  return isScriptObject(effect) ? effect : undefined;
}

export function findUnavailableShapes({ script, nodes }: Params): CustomScriptProblem[] {
  return nodes
    .filter(({ familyName, value, path }) => {
      if (familyName === "CardEffect") {
        return hasUnreadZoneTiming(value);
      }
      if (familyName === "Scaling") {
        return isInertScaling(value);
      }
      if (familyName !== "Action") {
        return false;
      }
      if (value.asDigiXrosMaterial === true || isInertAction(value)) {
        return true;
      }
      const isTopLevel = path.length === 4 && path[0] === "effects" && path[2] === "actions";
      const params = { action: value, effect: getEffect({ script, node: { familyName, value, path } }) };
      return isTopLevel && (isOwnPlayCostReduction(params) || isOwnDigivolutionCostReduction(params));
    })
    .map(({ path }) => ({ code: CustomScriptProblemCode.NOT_AVAILABLE.value, path }));
}
