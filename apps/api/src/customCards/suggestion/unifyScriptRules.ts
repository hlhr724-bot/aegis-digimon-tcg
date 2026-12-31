import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import { canonicalizeScript } from "#api/customCards/suggestion/canonicalizeScript";
import { getCardPredicates } from "#api/customCards/suggestion/getCardPredicates";
import { unifyScriptForms } from "#api/customCards/suggestion/unifyScriptForms";

type Fields = Record<string, unknown>;

const anyPlayCost = 99;

export function unifyScriptRules(script: unknown): unknown {
  return canonicalizeScript(unifyPredicates(canonicalizeScript(unifyScriptForms(unifyWatchers(script)))));
}

function unifyWatchers(script: unknown): unknown {
  return JSON.parse(JSON.stringify(script), (_, value: unknown) =>
    isFields(value) ? unifyAura(unifyLinkTiming(unifyCondition(withoutAnyPlayCost(value)))) : value,
  );
}

function withoutAnyPlayCost({ playCostLte, ...fields }: Fields): Fields {
  return playCostLte === undefined || playCostLte === anyPlayCost ? fields : { ...fields, playCostLte };
}

function unifyCondition(fields: Fields): Fields {
  const { condition, ...effect } = fields;
  const [action, ...others] = Array.isArray(effect.actions) ? (effect.actions as unknown[]) : [];
  const isMovable =
    effect.trigger !== undefined &&
    condition !== undefined &&
    others.length === 0 &&
    isFields(action) &&
    action.condition === undefined;
  return isMovable ? { ...effect, actions: [{ ...action, condition }] } : fields;
}

function unifyLinkTiming(effect: Fields): Fields {
  const [watcher, ...others] = Array.isArray(effect.actions) ? (effect.actions as unknown[]) : [];
  const isOwnLink =
    effect.isLinked === true &&
    others.length === 0 &&
    isFields(watcher) &&
    watcher.event === "whenLinked" &&
    isFields(watcher.sourceFilter) &&
    watcher.sourceFilter.isSelfRef === true;
  return isOwnLink ? { ...effect, trigger: "WhenLinking", actions: watcher.actions } : effect;
}

function unifyAura(action: Fields): Fields {
  const { effect, while: condition, ...aura } = action;
  if (action.kind !== "Aura" || !isFields(effect)) {
    return action;
  }
  const lasting = { ...aura, ...(condition !== undefined && { condition }), duration: "permanent" };
  if (effect.kind === "keyword") {
    return { ...lasting, kind: "GainKeyword", keyword: effect.keyword };
  }
  return effect.kind === "modifyDP" ? { ...lasting, kind: "ModifyDP", amount: effect.amount } : action;
}

function unifyPredicates(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(unifyPredicates);
  }
  if (!isFields(value)) {
    return value;
  }
  const isRule = "kind" in value && typeof value.kind === "string";
  const { predicates, others } = isRule ? { predicates: "{}", others: value } : getCardPredicates(value as Filter);
  return {
    ...Object.fromEntries(Object.entries(others).map(([key, child]) => [key, unifyPredicates(child)])),
    ...(predicates !== "{}" && { cards: predicates.toLowerCase() }),
  };
}

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
