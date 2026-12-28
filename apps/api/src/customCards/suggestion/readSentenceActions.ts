import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";
import { type BodyActions, findBodyActions } from "#api/customCards/suggestion/findBodyActions";
import { getSentencePartKey } from "#api/customCards/suggestion/getSentencePartKey";
import { isChoice } from "#api/customCards/suggestion/isChoice";
import { readPartWordings } from "#api/customCards/suggestion/readPartWordings";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";
import { splitClauseChain } from "#api/customCards/suggestion/splitClauseChain";
import { splitJoinedActions } from "#api/customCards/suggestion/splitJoinedActions";
import { type LeadingClause, splitLeadingClause } from "#api/customCards/suggestion/splitLeadingClause";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

type PartParams = { sentenceParts: SuggestionIndex["sentenceParts"]; part: SentencePart; clause: ClauseTemplate };
type Params = PartParams & { isWholeSentence?: boolean };

const boundToWholeSentence = /\bif you d(?:o|id)\b|\bthis effect\b|\binstead\b/;
const laterSentence = /[.>](?:then\b|[^<.]*\bthen,)|\.(?=.)/;
const { ACTION, PAID_CHOICE, TRIGGER, CONDITION, COST } = SentencePart;

export function readSentenceActions(params: Params): BodyActions | undefined {
  const { sentenceParts, part, clause } = params;
  const known = findPart(params);
  if (known !== undefined) {
    return known;
  }
  if (boundToWholeSentence.test(clause.template)) {
    return undefined;
  }
  const chain = splitClauseChain(clause);
  if (chain !== undefined) {
    return chain.some(({ template }) => template.startsWith("by "))
      ? undefined
      : joinParts(chain.map((chained) => readSentenceActions({ sentenceParts, part, clause: chained })));
  }
  const leading = splitLeadingClause(clause);
  if (leading !== undefined && laterSentence.test(leading.rest.template)) {
    return undefined;
  }
  if (leading === undefined) {
    for (const joined of splitJoinedActions(clause)) {
      const found = joinParts(joined.map((action) => readSentenceActions({ sentenceParts, part, clause: action })));
      if (found !== undefined) {
        return found;
      }
    }
    return undefined;
  }
  const lead = findPart({ sentenceParts, part: leading.part, clause: leading.lead });
  const rest =
    lead &&
    readSentenceActions({
      sentenceParts,
      part: getRestPart({ part, leading }),
      clause: leading.rest,
    });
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

function findPart({ sentenceParts, part, clause, isWholeSentence = false }: Params): BodyActions | undefined {
  for (const { template, values, phrases } of readPartWordings({ part, clause })) {
    if (isWholeSentence && phrases.length === 0) {
      continue;
    }
    const learned = sentenceParts.get(getSentencePartKey({ part, template }));
    const found = learned && findBodyActions({ template: learned, values });
    if (found !== undefined) {
      return { ...found, actions: unfoldPredicates({ value: found.actions, phrases }) as Action[] };
    }
  }
  return undefined;
}

function unfoldPredicates({ value, phrases }: { value: unknown; phrases: readonly string[] }): unknown {
  if (Array.isArray(value)) {
    return value.map((child) => unfoldPredicates({ value: child, phrases }));
  }
  if (typeof value !== "object" || value === null) {
    return value;
  }
  const { cards, ...others } = value as Record<string, unknown>;
  if (typeof cards === "string") {
    return { ...others, ...(JSON.parse(phrases[Number(cards.slice("cards ".length))] ?? "{}") as object) };
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, unfoldPredicates({ value: child, phrases })]),
  );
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
