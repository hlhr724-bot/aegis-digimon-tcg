import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import type { ClauseTemplate, ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { getCardPredicates } from "#api/customCards/suggestion/getCardPredicates";

export type CardPhrase = { start: number; end: number; firstSlot: number; slotCount: number; predicates: string };
type Reader = { text: string; position: number; values: readonly ClauseValue[]; nextSlot: number };
type NameReference = NonNullable<Filter["nameOrTrait"]>[number];
type Match = NameReference["match"];

const names = String.raw`\[\*\](?:(?:,or|,|\/|or)\[\*\])*`;
const colors = "red|blue|yellow|green|black|purple|white";
const kindByWord: Readonly<Record<string, Filter["kind"]>> = {
  digimon: ["Digimon"],
  tamer: ["Tamer"],
  option: ["Option"],
  "digi-egg": ["DigiEgg"],
  "digimon or tamer": ["Digimon", "Tamer"],
  "digimon and tamer": ["Digimon", "Tamer"],
};
const slot = /#|\[\*\]/g;
const phraseStart = /(?<![\w-])(?=[a-z#])|(?=\[\*\])/g;
const referredCard = /(?:\bthis|\bthat|\bthose|\bthese|\bsecurity|\blinked|\btop|\bbottom) ?$/;

export function readCardPhrases({ template, values }: ClauseTemplate): CardPhrase[] {
  const phrases: CardPhrase[] = [];
  let end = 0;
  for (const { index: start } of template.matchAll(phraseStart)) {
    if (start < end || referredCard.test(template.slice(0, start))) {
      continue;
    }
    const firstSlot = countSlots(template.slice(0, start));
    const reader = { text: template, position: start, values, nextSlot: firstSlot };
    const filter = readPhrase(reader);
    if (filter !== undefined && !isNameOnly(filter)) {
      end = reader.position;
      phrases.push({
        start,
        end,
        firstSlot,
        slotCount: countSlots(template.slice(start, end)),
        predicates: getCardPredicates(filter).predicates,
      });
    }
  }
  return phrases;
}

function isNameOnly({ nameOrTrait, ...others }: Filter): boolean {
  return Object.keys(others).length === 0 && nameOrTrait?.every(({ match }) => match === "nameExact") === true;
}

function countSlots(text: string): number {
  return text.match(slot)?.length ?? 0;
}

function readPhrase(reader: Reader): Filter | undefined {
  const first = readCard(reader);
  if (first === undefined) {
    return undefined;
  }
  const alternatives = [first];
  for (;;) {
    const before = { ...reader };
    const isAnother = take(reader, /,? ?or # ?/) !== undefined && takeNumber(reader) === 1;
    const another = isAnother ? readCard(reader) : undefined;
    if (another === undefined) {
      Object.assign(reader, before);
      return alternatives.length === 1 ? first : { or: alternatives };
    }
    alternatives.push(another);
  }
}

function readCard(reader: Reader): Filter | undefined {
  const filter: Filter = {};
  while (readLeadingPredicate({ reader, filter })) {
    continue;
  }
  const hasLeadingPredicate = Object.keys(filter).length > 0;
  const head = take(reader, /(digi-egg|digimon (?:or|and) tamer|digimon|tamer|option)s?(?: cards?)?(?![\w-])/);
  const kind = head && kindByWord[head[1] ?? ""];
  if (kind !== undefined) {
    filter.kind = kind;
  } else if (take(reader, /cards?(?![\w-])/) === undefined) {
    const tokens = hasLeadingPredicate ? undefined : takeNames(reader, new RegExp(`(${names})s?(?![\\w-])`));
    if (tokens === undefined) {
      return undefined;
    }
    return { nameOrTrait: [{ tokens, match: "nameExact" }] };
  }
  const alternative = readTrailingPredicates({ reader, filter });
  const isDescribed = Object.keys(filter).length > 0;
  return isDescribed || alternative !== undefined
    ? alternative === undefined
      ? filter
      : { ...filter, or: alternative }
    : undefined;
}

type PredicateParams = { reader: Reader; filter: Filter };

function readLeadingPredicate({ reader, filter }: PredicateParams): boolean {
  const state = take(reader, /(other|another|suspended|unsuspended|non-digi-egg)(?: |(?=\[))/)?.[1];
  if (state !== undefined) {
    Object.assign(
      filter,
      state === "suspended" || state === "unsuspended"
        ? { suspended: state === "suspended" }
        : state === "non-digi-egg"
          ? { kind: ["Digimon", "Tamer", "Option"] }
          : { excludeSelf: true },
    );
    return true;
  }
  const printedColors = take(
    reader,
    new RegExp(`((?:${colors})(?:(?:, or |, | or |/)(?:${colors}))*)(?: |(?=\\[))`),
  )?.[1];
  if (printedColors !== undefined) {
    filter.colors = (printedColors.match(new RegExp(colors, "g")) ?? []).map(
      (color) => `${color.charAt(0).toUpperCase()}${color.slice(1)}`,
    ) as Filter["colors"];
    return true;
  }
  const level = take(reader, /(?:level |lv\.)#(?: or (lower|higher))?(?: |(?=\[))/);
  if (level !== undefined) {
    Object.assign(filter, getLevel({ value: takeNumber(reader), limit: level[1] }));
    return true;
  }
  const cost = take(
    reader,
    /(?:(?:play|use) cost # or (lower|less|higher|more)|# (?:play|use) cost(?: or (lower|less|higher|more))?)(?: |(?=\[))/,
  );
  if (cost !== undefined) {
    Object.assign(filter, getCost({ value: takeNumber(reader), limit: cost[1] ?? cost[2] }));
    return true;
  }
  const dp = take(reader, /# dp or (lower|less|higher|more)(?: |(?=\[))/);
  if (dp !== undefined) {
    filter.dp = { op: getOperator(dp[1]), value: takeNumber(reader) };
    return true;
  }
  const traits = takeNames(reader, new RegExp(`(${names})trait `));
  if (traits !== undefined) {
    addNames({ filter, tokens: traits, match: "trait" });
    return true;
  }
  return false;
}

function readTrailingPredicates({ reader, filter }: PredicateParams): Filter[] | undefined {
  let start = / ?with ?/;
  for (;;) {
    const before = { ...reader };
    const hasStart = take(reader, start) !== undefined;
    const found = hasStart ? readTrailingPredicate({ reader, filter }) : undefined;
    if (found === undefined) {
      Object.assign(reader, before);
      return undefined;
    }
    const alternatives = [found];
    for (;;) {
      const beforeOr = { ...reader };
      const alternative =
        take(reader, / ?or ?(?:with ?)?/) === undefined ? undefined : readTrailingPredicate({ reader, filter });
      if (alternative === undefined) {
        Object.assign(reader, beforeOr);
        break;
      }
      alternatives.push(alternative);
    }
    if (alternatives.every(({ nameOrTrait }) => nameOrTrait !== undefined) && filter.nameOrTrait === undefined) {
      filter.nameOrTrait = alternatives.flatMap(({ nameOrTrait = [] }) => nameOrTrait);
    } else if (alternatives.length === 1 && !Object.keys(found).some((key) => key in filter)) {
      Object.assign(filter, found);
    } else if (alternatives.length > 1) {
      return alternatives;
    } else {
      Object.assign(reader, before);
      return undefined;
    }
    start = / ?and ?(?:with ?)?/;
  }
}

function readTrailingPredicate({ reader, filter }: PredicateParams): Filter | undefined {
  const traits = takeNames(reader, new RegExp(`(?:the|an?)? ?(${names})trait(?![\\w-])`));
  if (traits !== undefined) {
    return { nameOrTrait: [{ tokens: traits, match: "trait" }] };
  }
  const before = { ...reader };
  const tokens = takeNames(reader, new RegExp(`(${names})(?=in )`));
  const place =
    tokens && take(reader, /in (?:its|their) (names?|texts?|traits)(?![\w-])|in (?:one|any) of (?:its|their) traits/);
  if (tokens !== undefined && place !== undefined) {
    return { nameOrTrait: [{ tokens, match: getNameMatch(place[1]) }] };
  }
  Object.assign(reader, before);
  const cost = take(reader, /an? (?:play|use|play or use) cost of #(?: or (less|lower|more|higher))?/);
  if (cost !== undefined) {
    const comparison = getCost({ value: takeNumber(reader), limit: cost[1] });
    if (!filter.kind && /^an? use cost/.test(cost[0])) {
      return { kind: ["Option"], ...comparison };
    }
    return comparison;
  }
  const dp = take(reader, /# dp or (less|lower|more|higher)/);
  if (dp !== undefined) {
    return { dp: { op: getOperator(dp[1]), value: takeNumber(reader) } };
  }
  if (take(reader, /no digivolution cards/) !== undefined) {
    return { digivolutionCards: "none" };
  }
  return take(reader, /inherited effects/) === undefined ? undefined : { hasInheritedEffects: true };
}

function getNameMatch(place: string | undefined): Match {
  if (place === undefined) {
    return "traitContains";
  }
  return place.startsWith("name") ? "name" : place.startsWith("text") ? "text" : "trait";
}

function addNames({ filter, tokens, match }: { filter: Filter; tokens: string[]; match: Match }): void {
  filter.nameOrTrait = [...(filter.nameOrTrait ?? []), { tokens, match }];
}

function getOperator(limit: string | undefined): "lte" | "gte" {
  return limit === "lower" || limit === "less" ? "lte" : "gte";
}

function getLevel({ value, limit }: { value: number; limit: string | undefined }): Filter {
  return limit === undefined ? { levels: [value] } : { levelComparison: { op: getOperator(limit), value } };
}

function getCost({ value, limit }: { value: number; limit: string | undefined }): Filter {
  if (limit === undefined) {
    return { playCostOneOf: [value] };
  }
  return getOperator(limit) === "lte" ? { playCostLte: value } : { playCostGte: value };
}

function take(reader: Reader, pattern: RegExp): RegExpExecArray | undefined {
  const sticky = new RegExp(pattern.source, "y");
  sticky.lastIndex = reader.position;
  const match = sticky.exec(reader.text) ?? undefined;
  if (match !== undefined) {
    reader.position = sticky.lastIndex;
  }
  return match;
}

function takeNumber(reader: Reader): number {
  reader.nextSlot += 1;
  return Number(reader.values[reader.nextSlot - 1]);
}

function takeNames(reader: Reader, pattern: RegExp): string[] | undefined {
  const match = take(reader, pattern);
  if (match === undefined) {
    return undefined;
  }
  const firstSlot = reader.nextSlot;
  reader.nextSlot += countSlots(match[1] ?? "");
  return reader.values.slice(firstSlot, reader.nextSlot).map(String);
}
