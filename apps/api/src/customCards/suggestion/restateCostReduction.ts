type Fields = Record<string, unknown>;

const cardFilters = ["nameOrTrait", "names", "traits", "kind", "kinds", "colors", "levels", "levelComparison"];

export function restateCostReduction(effect: Fields): Fields {
  const { trigger, actions } = effect;
  const isOnField = trigger !== "Static" && trigger !== "BeforePayCost";
  if (!Array.isArray(actions) || actions.length === 0 || (isOnField && !actions.every(isDigivolvingIntoThisCard))) {
    return effect;
  }
  if (trigger === "BeforePayCost" && actions.every(isPaidOnTheSpot)) {
    return effect;
  }
  const restated = actions.map((action: Fields) => restatePlayCost(action) ?? restateDigivolutionCost(action));
  return restated.every((action) => action !== undefined)
    ? { ...effect, trigger: "Static", actions: restated }
    : effect;
}

function restatePlayCost(action: Fields): Fields | undefined {
  if (action.kind !== "Replacement" || action.event !== "wouldBePlayed" || isForOtherCards(action.sourceFilter)) {
    return undefined;
  }
  const nested = Array.isArray(action.actions) ? (action.actions as Fields[]) : [];
  const reduction = action.mode === "reduceCost" ? action : nested.find(isPlayCostReduction);
  if (reduction === undefined) {
    return undefined;
  }
  const payments = nested.filter((item) => item !== reduction);
  const placement = readPlacement(payments);
  const cost = reduction.cost ?? action.cost ?? readDeletion(payments) ?? placement;
  const { additionalEffects } = action;
  if (
    cost === undefined
      ? payments.length > 0 || additionalEffects !== undefined
      : reduction.additionalEffects !== additionalEffects
  ) {
    return undefined;
  }
  const { amountPerPlaced } = reduction;
  const isPaidPerCard = reduction.amountFromPaidCost === true || amountPerPlaced !== undefined || cost === placement;
  const condition = reduction.condition ?? action.condition;
  const scaling = reduction.scaling ?? action.scaling;
  const raw = reduction.raw ?? action.raw;
  return {
    kind: "Replacement",
    event: "wouldBePlayed",
    mode: "reduceCost",
    amount: amountPerPlaced ?? reduction.amount,
    sourceFilter: { isSelfRef: true },
    ...(reduction.whileInHand === true && { whileInHand: true }),
    ...(cost === undefined
      ? { ...(condition !== undefined && { condition }), ...(scaling !== undefined && { scaling }) }
      : {
          cost,
          optional: true,
          abortOnDecline: true,
          ...(isPaidPerCard && { amountFromPaidCost: true }),
          ...(additionalEffects !== undefined && { additionalEffects }),
        }),
    ...(raw !== undefined && { raw }),
  };
}

function restateDigivolutionCost(action: Fields): Fields | undefined {
  const { kind, event, sourceFilter, into, actions, condition, scaling } = action;
  const isOnField = isFields(sourceFilter) && sourceFilter.isSelfRef === true;
  if (kind !== "Replacement" || event !== "wouldDigivolve" || isOnField || !Array.isArray(actions)) {
    return undefined;
  }
  const zone = isFields(into) ? into.zone : undefined;
  const isPaid = actions.some((reduction: Fields) => reduction.cost !== undefined);
  return {
    kind,
    event,
    ...(sourceFilter !== undefined && { sourceFilter }),
    into: { isSelfRef: true, ...(zone !== undefined && { zone }) },
    ...(condition !== undefined && { condition }),
    ...(scaling !== undefined && !isPaid && { scaling }),
    actions,
  };
}

function isDigivolvingIntoThisCard({ kind, event, into }: Fields): boolean {
  return kind === "Replacement" && event === "wouldDigivolve" && isFields(into) && into.isSelfRef === true;
}

function isPaidOnTheSpot(action: Fields): boolean {
  return isPlayCostReduction(action) && action.cost !== undefined;
}

function isForOtherCards(filter: unknown): boolean {
  return isFields(filter) && cardFilters.some((key) => filter[key] !== undefined);
}

function isPlayCostReduction({ kind, event, mode }: Fields): boolean {
  return kind === "Replacement" && event === "wouldBePlayed" && mode === "reduceCost";
}

function readDeletion(payments: readonly Fields[]): Fields | undefined {
  const [payment, ...others] = payments;
  return payment?.kind === "Delete" && others.length === 0 ? { kind: "deleteOwn", target: payment.target } : undefined;
}

function readPlacement(payments: readonly Fields[]): Fields | undefined {
  const [selection, ...others] = payments;
  const selected = selection?.kind === "SelectBind" && isFields(selection.target) ? selection.target : undefined;
  if (selected === undefined || others.at(-1)?.kind !== "PlaceUnder") {
    return undefined;
  }
  const { filter, count } = selected;
  return { kind: "place", target: { filter, count }, host: "self" };
}

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
