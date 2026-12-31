import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import { addToGroup } from "#api/customCards/suggestion/addToGroup";
import { getCardPredicates } from "#api/customCards/suggestion/getCardPredicates";
import { getSentencePartKey } from "#api/customCards/suggestion/getSentencePartKey";
import { hasPieceEvidence } from "#api/customCards/suggestion/hasPieceEvidence";
import type { ClauseObservation } from "#api/customCards/suggestion/LearnedTemplate";
import type { ScriptedPart } from "#api/customCards/suggestion/listSentenceParts";
import { printClauseTemplate } from "#api/customCards/suggestion/printClauseTemplate";
import { readPartWordings } from "#api/customCards/suggestion/readPartWordings";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";

type Params = {
  groups: Map<string, ClauseObservation[]>;
  parts: readonly ScriptedPart[];
  cardIds: readonly string[];
  reminders: ReadonlySet<string>;
};

const boundToOtherPart =
  /"(?:fromSelectionRef|selectionRef|sameTarget|bindAs|bindResultAs|bindHostAs|storeAs|trackCount|countSource|sourceRef|boundRef|boundTo)"|ifThisEffect|TriggerSource|trigger(?:Subject|Defender|Deleted)|last(?:Deleted|Played)|usePaidCount|hisEffect|ThisWay/;
const pronoun = /\b(?:it|that|those|they|them|this card|this effect)\b/;

export function collectSentenceParts({ groups, parts, cardIds, reminders }: Params): void {
  for (const [position, { part, clause, actions }] of parts.entries()) {
    const piece = { effects: [{ trigger: "Static" as const, actions: withoutProse(actions) }] };
    const script = JSON.stringify(piece).toLowerCase();
    const isWhole = position === 0;
    if (
      /\bthis card\b/.test(clause.template) ||
      script.includes('"raw"') ||
      (script.includes('"kind":"place"') && !script.includes('"destination"')) ||
      (part === SentencePart.PAID_CHOICE.value && !/"(?:optional|upto)":true/.test(script)) ||
      clause.values.some((value) => typeof value === "string" && !script.includes(value.toLowerCase())) ||
      (!isWhole &&
        (pronoun.test(clause.template) ||
          boundToOtherPart.test(JSON.stringify(piece)) ||
          !hasPieceEvidence({ text: printClauseTemplate(clause), piece, reminders })))
    ) {
      continue;
    }
    const scripted = listPredicates(piece);
    const wording = readPartWordings({ part, clause }).find(({ phrases }) =>
      phrases.every((phrase) => scripted.has(phrase)),
    );
    if (wording !== undefined) {
      const { template, values, phrases } = wording;
      const key = getSentencePartKey({ part, template });
      const folded = foldPredicates({ value: piece, phrases }) as typeof piece;
      for (const cardId of cardIds) {
        addToGroup({ groups, key, item: { cardId, values, piece: folded } });
      }
    }
  }
}

function withoutProse(actions: readonly Action[]): Action[] {
  return JSON.parse(JSON.stringify(actions), function (this: unknown, key: string, value: unknown) {
    const isKeywordText = typeof this === "object" && this !== null && "keyword" in this;
    return key === "effectTextPart" || key === "costTextEmphasis" || (key === "raw" && !isKeywordText)
      ? undefined
      : value;
  }) as Action[];
}

function listPredicates(value: unknown): Set<string> {
  if (typeof value !== "object" || value === null) {
    return new Set();
  }
  const own = Array.isArray(value) ? [] : [getCardPredicates(value as Filter).predicates];
  return new Set([...own, ...Object.values(value).flatMap((child) => [...listPredicates(child)])]);
}

function foldPredicates({ value, phrases }: { value: unknown; phrases: readonly string[] }): unknown {
  if (Array.isArray(value)) {
    return value.map((child) => foldPredicates({ value: child, phrases }));
  }
  if (typeof value !== "object" || value === null) {
    return value;
  }
  const { predicates, others } = getCardPredicates(value as Filter);
  const phrase = phrases.indexOf(predicates);
  const isFolded = phrase >= 0;
  return {
    ...Object.fromEntries(
      Object.entries(isFolded ? others : value).map(([key, child]) => [key, foldPredicates({ value: child, phrases })]),
    ),
    ...(isFolded && { cards: `cards ${phrase}` }),
  };
}
