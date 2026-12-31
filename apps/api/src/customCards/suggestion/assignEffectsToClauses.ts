import type { CardEffect } from "@aegis/shared/effects/ir/card";
import { PRINTED_TIMING_LABELS } from "@aegis/shared/effects/printedClauses";
import type { CardTextClause } from "#api/customCards/suggestion/CardTextClause";
import { getEffectTiming } from "#api/customCards/suggestion/getEffectTiming";
import { listClauseTimings } from "#api/customCards/suggestion/listClauseTimings";

type Params = {
  clauses: readonly CardTextClause[];
  effects: readonly CardEffect[];
  isProven: (match: { text: string; effects: CardEffect[] }) => boolean;
};
type Slot = { clause: CardTextClause; timing: string };
type Assignment = readonly (Slot | undefined)[];
type Score = readonly [clauses: number, effects: number, inOrder: number];

const assignmentsMax = 20_000;

export function assignEffectsToClauses({ clauses, effects, isProven }: Params): Map<CardTextClause, CardEffect[]> {
  const whole = findBestAssignment({ clauses, effects, isProven });
  if (whole.size === clauses.length || effects.every(({ actions }) => actions.length < 2)) {
    return whole;
  }
  const wholeByPart = new Map(
    effects.flatMap((effect) =>
      effect.actions.map((action): [CardEffect, CardEffect] => [{ ...effect, actions: [action] }, effect]),
    ),
  );
  const split = joinParts({
    assigned: findBestAssignment({ clauses, effects: [...wholeByPart.keys()], isProven }),
    wholeByPart,
  });
  return split.size > whole.size ? split : whole;
}

type JoinParams = {
  assigned: ReadonlyMap<CardTextClause, readonly CardEffect[]>;
  wholeByPart: ReadonlyMap<CardEffect, CardEffect>;
};

function joinParts({ assigned, wholeByPart }: JoinParams): Map<CardTextClause, CardEffect[]> {
  const used = new Set([...assigned.values()].flat());
  const isDivided = (effect: CardEffect | undefined) =>
    [...wholeByPart].every(([part, whole]) => whole !== effect || used.has(part));
  return new Map(
    [...assigned]
      .filter(([, parts]) => parts.every((part) => isDivided(wholeByPart.get(part))))
      .map(([clause, parts]) => [
        clause,
        [...new Set(parts.map((part) => wholeByPart.get(part) ?? part))].map((whole) => ({
          ...whole,
          actions: parts.filter((part) => wholeByPart.get(part) === whole).flatMap(({ actions }) => actions),
        })),
      ]),
  );
}

function findBestAssignment({ clauses, effects, isProven }: Params): Map<CardTextClause, CardEffect[]> {
  const slots = clauses.flatMap((clause) => listClauseTimings(clause.labels).map((timing) => ({ clause, timing })));
  const choices = effects.map((effect) => [...listFittingSlots({ slots, effect }), undefined]);
  if (choices.reduce((total, { length }) => total * length, 1) > assignmentsMax) {
    return new Map();
  }
  const provenByMatch = new Map<string, boolean>();
  const listMatches = (assignment: Assignment) =>
    slots.map((slot) => ({ slot, matched: effects.filter((_, index) => assignment[index] === slot) }));
  const isProvenMatch = ({ slot, matched }: { slot: Slot; matched: CardEffect[] }) => {
    const key = [slots.indexOf(slot), ...matched.map((effect) => effects.indexOf(effect))].join();
    const isKnown =
      provenByMatch.get(key) ?? (matched.length > 0 && isProven({ text: slot.clause.text, effects: matched }));
    provenByMatch.set(key, isKnown);
    return isKnown;
  };
  let best: { score: Score; matches: Map<CardTextClause, CardEffect[]> } = { score: [0, 0, 0], matches: new Map() };
  for (const assignment of listAssignments(choices)) {
    const bySlot = listMatches(assignment);
    const unproven = new Set(bySlot.filter((match) => !isProvenMatch(match)).map(({ slot }) => slot.clause));
    const matches = new Map<CardTextClause, CardEffect[]>();
    for (const { slot, matched } of bySlot.filter((match) => !unproven.has(match.slot.clause))) {
      matches.set(slot.clause, [...(matches.get(slot.clause) ?? []), ...matched]);
    }
    const positions = [...matches.values()].flat().map((effect) => effects.indexOf(effect));
    const inOrder = positions.filter((position, index) => position > (positions[index - 1] ?? -1)).length;
    const score: Score = [matches.size, positions.length, inOrder];
    if (isBetter({ score, than: best.score })) {
      best = { score, matches };
    }
  }
  return best.matches;
}

function listFittingSlots({ slots, effect }: { slots: readonly Slot[]; effect: CardEffect }): Slot[] {
  const timing = getEffectTiming(effect);
  const exact = slots.filter((slot) => slot.timing === timing);
  const label = PRINTED_TIMING_LABELS[effect.trigger]?.toLowerCase() ?? "";
  return exact.length > 0
    ? exact
    : slots.filter(
        ({ clause }) => label.endsWith("turns") || label === "your turn" || clause.text.toLowerCase().includes(label),
      );
}

function* listAssignments(choices: readonly (readonly (Slot | undefined)[])[]): Generator<Assignment> {
  const [first, ...rest] = choices;
  if (first === undefined) {
    yield [];
    return;
  }
  for (const choice of first) {
    for (const others of listAssignments(rest)) {
      yield [choice, ...others];
    }
  }
}

function isBetter({ score, than }: { score: Score; than: Score }): boolean {
  const difference = score.map((value, index) => value - (than[index] ?? 0)).find((value) => value !== 0);
  return difference !== undefined && difference > 0;
}
