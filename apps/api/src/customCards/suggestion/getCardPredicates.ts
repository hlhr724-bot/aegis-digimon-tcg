import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import { groupBy } from "#api/customCards/suggestion/groupBy";

type CardPredicates = { predicates: string; others: Filter };
type NameReferences = NonNullable<Filter["nameOrTrait"]>;

const predicateKeys: ReadonlySet<string> = new Set([
  "kind",
  "colors",
  "levels",
  "levelComparison",
  "dp",
  "playCostLte",
  "playCostGte",
  "playCostOneOf",
  "nameOrTrait",
  "suspended",
  "excludeSelf",
  "digivolutionCards",
  "hasInheritedEffects",
  "or",
] satisfies (keyof Filter)[]);

export function getCardPredicates(filter: Filter): CardPredicates {
  const entries = Object.entries(getPrintedForm(filter));
  const own = Object.fromEntries(entries.filter(([key]) => predicateKeys.has(key))) as Filter;
  const { or = [{}], ...shared } = own;
  const alternatives = mergeKinds(
    or.map((alternative) => sortPredicates({ ...shared, ...getPrintedForm(alternative) })),
  );
  const predicates = alternatives.length === 1 ? (alternatives[0] ?? {}) : { or: alternatives };
  return {
    predicates: JSON.stringify(predicates),
    others: Object.fromEntries(entries.filter(([key]) => !predicateKeys.has(key))),
  };
}

function mergeKinds(alternatives: readonly Filter[]): Filter[] {
  const groups = groupBy(alternatives, ({ kind, ...others }) => JSON.stringify([kind === undefined, others]));
  return groups.map((group) =>
    sortPredicates({
      ...group[0],
      ...(group[0]?.kind !== undefined && { kind: [...new Set(group.flatMap(({ kind }) => kind ?? []))] }),
    }),
  );
}

function getPrintedForm({ traits, traitContains, unsuspended, ...filter }: Filter): Filter {
  const nameOrTrait: NameReferences = [
    ...(filter.nameOrTrait ?? []),
    ...(traits === undefined ? [] : [{ tokens: traits, match: "trait" as const }]),
    ...(traitContains === undefined ? [] : [{ tokens: traitContains, match: "traitContains" as const }]),
  ];
  return {
    ...filter,
    ...(unsuspended === true && { suspended: false }),
    ...(filter.levelComparison?.op === "eq" &&
      Object.keys(filter.levelComparison).length === 2 && {
        levels: [Number(filter.levelComparison.value)],
        levelComparison: undefined,
      }),
    ...(nameOrTrait.length > 0 && { nameOrTrait: groupNames(nameOrTrait) }),
  };
}

function groupNames(references: NameReferences): NameReferences {
  const groups = groupBy(references, ({ match, negate = false }) => `${match}:${negate}`);
  return groups.flatMap(([first, ...others]) => {
    if (first === undefined) {
      return [];
    }
    const { orPrevious: _, tokens, match, ...reference } = first;
    return [{ match, ...reference, tokens: [tokens, ...others.map((other) => other.tokens)].flat() }];
  });
}

function sortPredicates(filter: Filter): Filter {
  const sorted = Object.entries(filter)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => [key, key === "kind" || key === "colors" ? [...(value as string[])].sort() : value] as const)
    .sort(([first], [second]) => (first < second ? -1 : 1));
  return Object.fromEntries(sorted);
}
