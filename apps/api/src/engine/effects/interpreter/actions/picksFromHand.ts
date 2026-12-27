import type { Action, Filter, Target } from "@aegis/shared";

function includesHand(...zones: unknown[]): boolean {
  return zones.flat().includes("hand");
}

function isPlainPick(target: Target | undefined): boolean {
  return (
    target !== undefined &&
    (target.count === 1 || target.upTo === true) &&
    target.countModifier === undefined &&
    target.chooser !== "opponent" &&
    !target.isSelf &&
    !target.filter.isSelfRef &&
    !target.requiredNamesExact?.length &&
    !target.requiredNamesExactUpTo?.length &&
    !target.distinctLevels &&
    target.untilHandSize === undefined &&
    (target.minimum ?? 0) === 0
  );
}

function hasOneHost(target: Target | undefined): boolean {
  return (
    target !== undefined &&
    target.count === 1 &&
    target.countModifier === undefined &&
    target.chooser !== "opponent" &&
    target.upTo !== true
  );
}

function picksDnaResultFromHand(action: Extract<Action, { kind: "DnaDigivolve" }>): boolean {
  if (action.into === undefined) return false;
  const into = action.into as Filter | Target;
  const filter = "filter" in into ? (into as Target).filter : (into as Filter);
  return filter.isSelfRef !== true && includesHand(filter.zone ?? "hand");
}

function placesUnderFromHand(action: Extract<Action, { kind: "PlaceUnder" }>): boolean {
  if (
    action.mixedSources !== undefined ||
    action.fromEggDeck === true ||
    action.fromDeckTop === true ||
    action.targetIsPermanent === true ||
    action.fromSelectedPermanentDigivolutionCards === true ||
    action.underTamerHostScope !== undefined ||
    !isPlainPick(action.target)
  )
    return false;
  if (action.from?.length) return includesHand(action.from);
  if (action.target.from?.length) return includesHand(action.target.from);
  return action.target.filter.zone === undefined || includesHand(action.target.filter.zone);
}

function securesFromHand(action: Extract<Action, { kind: "SecurityManipulation" }>): boolean {
  if (action.controller === "opponent" || action.source === undefined) return false;
  if (typeof action.source === "string") {
    return action.op !== "placeAsSecurity" && (action.source === "hand" || action.source === "handOrTrash");
  }
  if (!isPlainPick(action.source)) return false;
  if (action.op === "placeAsSecurity") return includesHand(action.from);
  return (
    (action.op === "addTop" || action.op === "addBottom" || action.op === "addTopOrBottom") &&
    includesHand(action.source.filter.zone)
  );
}

export function picksFromHand(action: Action): boolean {
  switch (action.kind) {
    case "PlayMultiple":
      return includesHand(action.from);
    case "PlayWithoutCost":
    case "PlayFromZone":
      return includesHand(action.from, action.target.filter.zone);
    case "Digivolve":
      return action.into !== undefined && hasOneHost(action.target) && includesHand(action.from ?? "hand");
    case "DnaDigivolve":
      return picksDnaResultFromHand(action);
    case "AppFuse":
      return hasOneHost(action.source) && includesHand(action.from);
    case "PlaceUnder":
      return placesUnderFromHand(action);
    case "Link":
      return isPlainPick(action.target) && includesHand(action.from ?? "hand");
    case "UseOptionWithoutCost":
      return (
        (action.filter ?? action.target?.filter)?.isSelfRef !== true &&
        includesHand(action.from, action.target?.from, action.target?.filter.zone, action.filter?.zone)
      );
    case "SecurityManipulation":
      return securesFromHand(action);
    case "PlaceInBattleAreaSelf":
      return isPlainPick(action.target) && includesHand(action.target?.from, action.target?.filter.zone);
    case "Trash":
      return action.chooser !== "opponent" && isPlainPick(action.target) && includesHand(action.target.filter.zone);
    case "Return":
      return isPlainPick(action.target) && includesHand(action.from, action.target.filter.zone);
    default:
      return false;
  }
}
