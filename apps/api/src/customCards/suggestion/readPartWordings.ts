import type { ClauseTemplate, ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { type CardPhrase, readCardPhrases } from "#api/customCards/suggestion/readCardPhrases";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";
import { suggestionLimits } from "#api/customCards/suggestion/suggestionLimits";

type Params = { part: SentencePart; clause: ClauseTemplate };
export type PartWording = { template: string; values: ClauseValue[]; phrases: string[] };

export function readPartWordings({ part, clause }: Params): PartWording[] {
  const phrases = readCardPhrases(clause).filter(
    ({ predicates }, position, all) => all.findIndex((other) => other.predicates === predicates) === position,
  );
  const count = phrases.length <= suggestionLimits.cardPhrasesMax ? 2 ** phrases.length : 1;
  return Array.from({ length: count }, (_, kept) =>
    foldPhrases({ part, clause, phrases: phrases.filter((__, position) => (kept & (2 ** position)) === 0) }),
  );
}

type FoldParams = Params & { phrases: readonly CardPhrase[] };

function foldPhrases({ part, clause, phrases }: FoldParams): PartWording {
  let template = "";
  let end = 0;
  let nextSlot = 0;
  const values: ClauseValue[] = [];
  for (const phrase of phrases) {
    template += `${clause.template.slice(end, phrase.start)}{${part === SentencePart.TRIGGER.value ? getKinds(phrase) : ""}cards}`;
    values.push(...clause.values.slice(nextSlot, phrase.firstSlot));
    end = phrase.end;
    nextSlot = phrase.firstSlot + phrase.slotCount;
  }
  return {
    template: template + clause.template.slice(end),
    values: [...values, ...clause.values.slice(nextSlot)],
    phrases: phrases.map(({ predicates }) => predicates),
  };
}

function getKinds({ predicates }: CardPhrase): string {
  const { kind } = JSON.parse(predicates) as { kind?: unknown };
  return Array.isArray(kind) ? `${kind.join(" ")} ` : "";
}
