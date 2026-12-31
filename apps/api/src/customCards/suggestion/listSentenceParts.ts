import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { Condition } from "@aegis/shared/effects/ir/predicates/conditions";
import type { Cost } from "@aegis/shared/effects/ir/predicates/costs";
import { canonicalizeScript } from "#api/customCards/suggestion/canonicalizeScript";
import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";
import { isChoice } from "#api/customCards/suggestion/isChoice";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";
import { splitClauseChain } from "#api/customCards/suggestion/splitClauseChain";
import { splitJoinedActions } from "#api/customCards/suggestion/splitJoinedActions";
import { splitLeadingClause } from "#api/customCards/suggestion/splitLeadingClause";

type Params = { part: SentencePart; clause: ClauseTemplate; actions: readonly Action[] };
export type ScriptedPart = { part: SentencePart; clause: ClauseTemplate; actions: readonly Action[] };
type PaidFields = { abortOnDecline?: boolean; allowCostWithoutTarget?: boolean; payCostBeforeOptional?: boolean };
type Watcher = Action & { actions: Action[] };

const { ACTION, PAID_CHOICE, TRIGGER, CONDITION, COST } = SentencePart;

export function listSentenceParts({ part, clause, actions }: Params): ScriptedPart[] {
  return [{ part, clause, actions }, ...listInnerParts({ part, clause, actions })];
}

function listInnerParts({ part, clause, actions }: Params): ScriptedPart[] {
  const leading = splitLeadingClause(clause);
  const chain = splitClauseChain(clause);
  if (leading?.part !== TRIGGER.value && chain !== undefined) {
    return chain.length === actions.length ? pairParts({ part, clauses: chain, actions }) : [];
  }
  if (leading === undefined) {
    const joined = splitJoinedActions(clause);
    return joined.length === 1 && actions.length === 2 ? pairParts({ part, clauses: joined[0] ?? [], actions }) : [];
  }
  const { lead, rest } = leading;
  if (leading.part === TRIGGER.value) {
    const watchers = actions.filter(isWatcher);
    const inner = watchers[0]?.actions ?? [];
    const hasHiddenCondition =
      !rest.template.startsWith("if ") && inner.some(({ condition }) => condition !== undefined);
    return !hasHiddenCondition &&
      watchers.length === actions.length &&
      watchers.every((watcher) => isSameScript(watcher.actions, inner))
      ? [
          { part: TRIGGER.value, clause: lead, actions: watchers.map((watcher) => ({ ...watcher, actions: [] })) },
          ...listSentenceParts({ part: ACTION.value, clause: rest, actions: inner }),
        ]
      : [];
  }
  const [first, ...others] = actions;
  if (first === undefined) {
    return [];
  }
  if (leading.part === CONDITION.value) {
    const { condition } = first;
    return condition !== undefined && others.every((other) => isSameScript(other.condition, condition))
      ? [
          { part: CONDITION.value, clause: lead, actions: [holdCondition(condition)] },
          ...listSentenceParts({ part, clause: rest, actions: actions.map(withoutCondition) }),
        ]
      : [];
  }
  const {
    cost,
    optional,
    abortOnDecline,
    allowCostWithoutTarget: _,
    payCostBeforeOptional: __,
    ...paid
  }: Action & PaidFields = first;
  return others.length === 0 && typeof cost === "object" && optional === true && abortOnDecline === true
    ? [
        {
          part: COST.value,
          clause: lead,
          actions: [{ kind: "CostGatedBlock", cost: withoutOptional(cost), actions: [] }],
        },
        ...listSentenceParts({
          part: isChoice(rest) ? PAID_CHOICE.value : part,
          clause: rest,
          actions: first.kind === "CostGatedBlock" ? first.actions : [paid as Action],
        }),
      ]
    : [];
}

type PairParams = { part: SentencePart; clauses: readonly ClauseTemplate[]; actions: readonly Action[] };

function pairParts({ part, clauses, actions }: PairParams): ScriptedPart[] {
  return clauses.flatMap((clause, index) =>
    listSentenceParts({ part, clause, actions: actions.slice(index, index + 1) }),
  );
}

function holdCondition(condition: Condition): Action {
  return { kind: "CostGatedBlock", condition, actions: [] } as unknown as Action;
}

function withoutCondition({ condition: _, ...action }: Action): Action {
  return action as Action;
}

function withoutOptional({ optional: _, ...cost }: Cost): Cost {
  return cost;
}

function isWatcher(action: Action): action is Watcher {
  return (
    "actions" in action &&
    Array.isArray(action.actions) &&
    action.kind !== "CostGatedBlock" &&
    !("cost" in action && action.cost !== undefined)
  );
}

function isSameScript(first: unknown, second: unknown): boolean {
  return JSON.stringify(canonicalizeScript(first)) === JSON.stringify(canonicalizeScript(second));
}
