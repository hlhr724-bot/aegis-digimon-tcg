import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";
import { type BodyActions, findBodyActions } from "#api/customCards/suggestion/findBodyActions";
import { getSentencePartKey } from "#api/customCards/suggestion/getSentencePartKey";
import { isChoice } from "#api/customCards/suggestion/isChoice";
import { readContinuousActions } from "#api/customCards/suggestion/readContinuousActions";
import { readDnaAction } from "#api/customCards/suggestion/readDnaAction";
import { readLevelAdjustment } from "#api/customCards/suggestion/readLevelAdjustment";
import { readPartWordings } from "#api/customCards/suggestion/readPartWordings";
import { readPrintedAction } from "#api/customCards/suggestion/readPrintedAction";
import { readPrintedEvolution } from "#api/customCards/suggestion/readPrintedEvolution";
import { readPrintedWatcher } from "#api/customCards/suggestion/readPrintedWatcher";
import { readRepeatedAction } from "#api/customCards/suggestion/readRepeatedAction";
import { readSecurityChoice } from "#api/customCards/suggestion/readSecurityChoice";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";
import { splitClauseChain } from "#api/customCards/suggestion/splitClauseChain";
import { splitJoinedActions } from "#api/customCards/suggestion/splitJoinedActions";
import { type LeadingClause, splitLeadingClause } from "#api/customCards/suggestion/splitLeadingClause";
import { suggestionLimits } from "#api/customCards/suggestion/suggestionLimits";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

type PartParams = {
  sentenceParts: Pick<SuggestionIndex["sentenceParts"], "get">;
  part: SentencePart;
  clause: ClauseTemplate;
};
type Params = PartParams & { isWholeSentence?: boolean; isOption?: boolean; isAllTurns?: boolean };

const boundToWholeSentence = /\bif you d(?:o|id)\b|\bthis effect\b|\binstead\b/;
const laterSentence = /[.>](?:then\b|[^<.]*\bthen,)|\.(?=.)/;
const { ACTION, PAID_CHOICE, TRIGGER, CONDITION, COST } = SentencePart;

export function readSentenceActions(params: Params): BodyActions | undefined {
  const budget = { remaining: suggestionLimits.partAttemptsMax };
  return readParts({ ...params, budget });
}

type ReadParams = Params & { budget: { remaining: number } };

function readParts({ budget, ...params }: ReadParams): BodyActions | undefined {
  if (budget.remaining <= 0) {
    return undefined;
  }
  budget.remaining -= 1;
  const { sentenceParts, part, clause, isOption } = params;
  const known = findPart(params);
  if (known !== undefined) {
    return known;
  }
  if (part === ACTION.value && clause.template.startsWith("activate the effect below")) {
    return readRepeatedAction({ clause, read: (base) => findPart({ sentenceParts, part, clause: base }) });
  }
  if (part === ACTION.value && params.isWholeSentence) {
    const actions = readSecurityChoice(clause);
    if (actions) {
      return { actions, cardIds: [] };
    }
  }
  if (part === ACTION.value && clause.template.endsWith("this effect's level maximum")) {
    return readLevelAdjustment({ clause, read: (base) => findPart({ sentenceParts, part, clause: base }) });
  }
  if (boundToWholeSentence.test(clause.template)) {
    return undefined;
  }
  const chain = splitClauseChain(clause);
  if (chain !== undefined) {
    return chain.some(({ template }) => template.startsWith("by "))
      ? undefined
      : joinParts(chain.map((chained) => readParts({ budget, sentenceParts, part, clause: chained, isOption })));
  }
  const leading = splitLeadingClause(clause);
  if (leading === undefined) {
    for (const joined of splitJoinedActions(clause)) {
      const found = joinParts(joined.map((action) => readParts({ budget, sentenceParts, part, clause: action })));
      if (found !== undefined) {
        return found;
      }
    }
    return undefined;
  }
  const watchesEvent = part === SentencePart.CONTINUOUS_ACTION.value && leading.part === TRIGGER.value;
  if (laterSentence.test(leading.rest.template) && (!watchesEvent || !splitClauseChain(leading.rest))) {
    return undefined;
  }
  let lead = findPart({ sentenceParts, part: leading.part, clause: leading.lead });
  if (!lead && watchesEvent) {
    const watcher = readPrintedWatcher(leading.lead);
    if (watcher) {
      lead = { actions: [watcher], cardIds: [] };
    }
  }
  if (!lead) {
    return undefined;
  }
  const rest = readParts({
    budget,
    sentenceParts,
    part: getRestPart({ part, leading }),
    clause: leading.rest,
  });
  if (leading.part === CONDITION.value && rest?.actions.some((action) => action.condition)) {
    return undefined;
  }
  return (
    rest && {
      actions: applyLead({ part: leading.part, lead: lead.actions, actions: rest.actions }),
      cardIds: [...lead.cardIds, ...rest.cardIds],
    }
  );
}

type RestParams = { part: SentencePart; leading: LeadingClause };

function getRestPart({ part, leading }: RestParams): SentencePart {
  if (leading.part === COST.value && isChoice(leading.rest)) {
    return PAID_CHOICE.value;
  }
  return leading.part === TRIGGER.value ? ACTION.value : part;
}

function findPart({
  sentenceParts,
  part,
  clause,
  isWholeSentence = false,
  isOption,
  isAllTurns,
}: Params): BodyActions | undefined {
  const wordings = readPartWordings({ part, clause });
  for (const { template, values, phrases } of wordings) {
    if (isWholeSentence && phrases.length === 0) {
      continue;
    }
    const learned = sentenceParts.get(getSentencePartKey({ part, template }));
    const found = learned && findBodyActions({ template: learned, values });
    if (found !== undefined) {
      return { ...found, actions: unfoldPredicates({ value: found.actions, phrases }) as Action[] };
    }
  }
  const [wording] = wordings;
  if (!wording) {
    return undefined;
  }
  if (isWholeSentence && part === SentencePart.CONTINUOUS_ACTION.value) {
    const actions = readContinuousActions({ ...wording, isAllTurns });
    if (actions) {
      return { actions, cardIds: [] };
    }
  }
  const action =
    (part === ACTION.value ? readDnaAction({ clause, isOption }) : undefined) ??
    readPrintedEvolution({ part, ...wording }) ??
    readPrintedAction({ part, ...wording });
  return action && { actions: [action], cardIds: [] };
}

function unfoldPredicates({ value, phrases }: { value: unknown; phrases: readonly string[] }): unknown {
  if (Array.isArray(value)) {
    return value.map((child) => unfoldPredicates({ value: child, phrases }));
  }
  if (typeof value !== "object" || value === null) {
    return value;
  }
  const { cards, ...others } = value as Record<string, unknown>;
  const isFolded = typeof cards === "string";
  return {
    ...Object.fromEntries(
      Object.entries(isFolded ? others : value).map(([key, child]) => [
        key,
        unfoldPredicates({ value: child, phrases }),
      ]),
    ),
    ...(isFolded && (JSON.parse(phrases[Number(cards.slice("cards ".length))] ?? "{}") as object)),
  };
}

function joinParts(parts: readonly (BodyActions | undefined)[]): BodyActions | undefined {
  const known = parts.filter((part) => part !== undefined);
  return known.length < parts.length
    ? undefined
    : { actions: known.flatMap(({ actions }) => actions), cardIds: known.flatMap(({ cardIds }) => cardIds) };
}

type LeadParams = { part: SentencePart; lead: readonly Action[]; actions: Action[] };

function applyLead({ part, lead, actions }: LeadParams): Action[] {
  if (part === TRIGGER.value) {
    return lead.map((watcher) => ({ ...watcher, actions }) as Action);
  }
  const [holder] = lead;
  if (part === CONDITION.value) {
    return actions.map((action) => ({ ...action, condition: holder?.condition }) as Action);
  }
  const paid = actions.length === 1 ? actions[0] : { kind: "CostGatedBlock", actions };
  return [{ ...paid, cost: holder?.cost, optional: true, abortOnDecline: true } as Action];
}
