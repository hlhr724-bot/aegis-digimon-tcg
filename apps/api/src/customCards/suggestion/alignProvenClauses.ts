import type { CardDefinition } from "@aegis/shared/cards/types";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import { alignOfficialCard } from "#api/customCards/suggestion/alignOfficialCard";
import type { AlignedClause } from "#api/customCards/suggestion/alignOfficialCard";
import { assignEffectsToClauses } from "#api/customCards/suggestion/assignEffectsToClauses";
import { CardTextClauseKind } from "#api/customCards/suggestion/CardTextClauseKind";
import { findEvidenceGaps } from "#api/customCards/suggestion/findEvidenceGaps";
import { findReviewedClause } from "#api/customCards/suggestion/findReviewedClause";
import { listCardSections } from "#api/customCards/suggestion/listCardSections";
import { reviewedClauses } from "#api/customCards/suggestion/reviewedClauses";
import type { ReviewedClause } from "#api/customCards/suggestion/reviewedClauses";
import { reviewedEvidenceGaps } from "#api/customCards/suggestion/reviewedEvidenceGaps";

type Params = Omit<Parameters<typeof alignOfficialCard>[0], "definition"> & {
  definition: Parameters<typeof alignOfficialCard>[0]["definition"] & Pick<CardDefinition, "cardId">;
  reminders: ReadonlySet<string>;
};

const { TIMED, UNTIMED, KEYWORD } = CardTextClauseKind;
const effectKinds: ReadonlySet<string> = new Set([TIMED.value, UNTIMED.value, KEYWORD.value]);

export function alignProvenClauses({
  definition,
  effects,
  digivolutionRequirement,
  reminders,
}: Params): AlignedClause[] {
  const reviewed = reviewedEvidenceGaps[definition.cardId] ?? [];
  const isProven = ({ text, piece }: Pick<AlignedClause, "text" | "piece">) => {
    const { unread, unprinted } = findEvidenceGaps({ text, piece, reminders });
    return [...unread, ...unprinted].every((gap) => reviewed.includes(gap));
  };
  const sections = listCardSections({ definition, effects });
  const paired = sections
    .flatMap(({ section, clauses }) => clauses.map(({ text }) => ({ section, text })))
    .flatMap((clause) => pairReviewedClause({ clause, effects, cardId: definition.cardId }))
    .filter((aligned) => "piece" in aligned.reviewed || isProven(aligned));
  const isPaired = ({ section, text }: Pick<AlignedClause, "section" | "text">) =>
    paired.some((aligned) => aligned.section === section && aligned.text === text);
  const proven = [
    ...paired.map(({ section, text, piece }) => ({ section, text, piece })),
    ...alignOfficialCard({ definition, effects, digivolutionRequirement }).filter(
      (aligned) => !isPaired(aligned) && isProven(aligned),
    ),
  ];
  const pairedEffects = new Set(proven.flatMap(({ piece }) => piece.effects));
  const leftover = sections.flatMap(({ section, clauses, effects: printed }) => {
    const known = new Set(proven.filter((aligned) => aligned.section === section).map(({ text }) => text));
    const requirementLines = clauses.filter(({ kind }) => !effectKinds.has(kind));
    const assigned = assignEffectsToClauses({
      clauses: clauses.filter(({ kind, text }) => effectKinds.has(kind) && !known.has(text)),
      effects: printed.filter(
        (effect) =>
          !pairedEffects.has(effect) &&
          !requirementLines.some(
            ({ text }) => findEvidenceGaps({ text, piece: { effects: [effect] }, reminders }).unprinted.length === 0,
          ),
      ),
      isProven: ({ text, effects: matched }) => isProven({ text, piece: { effects: [mergeEffects(matched)] } }),
    });
    return [...assigned].map(([{ text }, matched]) => ({ section, text, piece: { effects: matched } }));
  });
  return [...proven, ...leftover];
}

type PairParams = Pick<Params, "effects"> & { cardId: string; clause: Pick<AlignedClause, "section" | "text"> };

function pairReviewedClause({ clause, effects, cardId }: PairParams): (AlignedClause & { reviewed: ReviewedClause })[] {
  const reviewed = findReviewedClause({ reviewed: reviewedClauses[cardId], text: clause.text });
  if (reviewed === undefined) {
    return [];
  }
  const piece =
    "piece" in reviewed
      ? reviewed.piece
      : {
          effects: reviewed.effects.flatMap((index) => {
            const effect = effects[index];
            return effect === undefined ? [] : leaveOut({ effect, kinds: reviewed.without ?? [] });
          }),
        };
  return [{ ...clause, piece, reviewed }];
}

type LeaveOutParams = { effect: CardEffect; kinds: readonly string[] };

function leaveOut({ effect, kinds }: LeaveOutParams): CardEffect {
  if (kinds.length === 0) {
    return effect;
  }
  const { keywords = [], ...others } = effect;
  const kept = keywords.filter(({ keyword }) => !kinds.includes(keyword));
  return {
    ...others,
    actions: effect.actions.filter(({ kind }) => !kinds.includes(kind)),
    ...(kept.length > 0 && { keywords: kept }),
  };
}

function mergeEffects(effects: readonly CardEffect[]): CardEffect {
  const [first] = effects;
  return {
    ...(first ?? { trigger: "Static" }),
    actions: effects.flatMap(({ actions }) => actions),
    keywords: effects.flatMap(({ keywords = [] }) => keywords),
  };
}
