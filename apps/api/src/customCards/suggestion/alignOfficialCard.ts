import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { isOptionSideEffect } from "@aegis/shared/customCards/isOptionSideEffect";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import { PRINTED_TIMING_LABELS } from "@aegis/shared/effects/printedClauses";
import type { DigivolutionRequirement } from "@aegis/shared/effects/ir/requirements/digivolve";
import { CardKind } from "@aegis/shared/schema/enums";
import type { CardTextClause } from "#api/customCards/suggestion/CardTextClause";
import { CardTextClauseKind } from "#api/customCards/suggestion/CardTextClauseKind";
import { getEffectTiming } from "#api/customCards/suggestion/getEffectTiming";
import { getKeywordName } from "#api/customCards/suggestion/getKeywordName";
import { listCardSections } from "#api/customCards/suggestion/listCardSections";
import { listClauseTimings } from "#api/customCards/suggestion/listClauseTimings";
import { listScriptLeaves } from "#api/customCards/suggestion/listScriptLeaves";
import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";
import { scriptProseKeys } from "#api/customCards/suggestion/scriptProseKeys";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

type Params = Parameters<typeof listCardSections>[0] & {
  digivolutionRequirement?: readonly DigivolutionRequirement[];
};
export type AlignedClause = { section: CustomTextSection; text: string; piece: ScriptPiece };
type SectionParams = { clauses: readonly CardTextClause[]; effects: readonly CardEffect[] };
type Pairs = Map<CardTextClause, CardEffect[]>;

const { EFFECT, OPTION } = CustomTextSection;
const { TIMED, UNTIMED, KEYWORD, DIGIVOLUTION } = CardTextClauseKind;
const placesItself = /"(?:PlaceInBattleAreaSelf|Delay)"/;

export function alignOfficialCard({ definition, effects, digivolutionRequirement = [] }: Params): AlignedClause[] {
  const isOption = definition.isDualCard !== true && definition.kinds?.includes(CardKind.Option) === true;
  return listCardSections({ definition, effects }).flatMap(({ section, clauses, effects: sectionEffects }) => {
    const pieces = new Map<CardTextClause, ScriptPiece>();
    for (const [clause, paired] of pairSection({ clauses, effects: sectionEffects })) {
      pieces.set(clause, { effects: paired });
    }
    if (section === EFFECT.value) {
      for (const [clause, requirements] of pairDigivolutions({ clauses, requirements: digivolutionRequirement })) {
        pieces.set(clause, { effects: [], digivolutionRequirement: requirements });
      }
    }
    if (section === OPTION.value) {
      for (const clause of clauses.filter(isArtsDigivolve)) {
        pieces.set(clause, { effects: [] });
      }
    }
    return clauses.flatMap((clause) => {
      const piece = pieces.get(clause);
      if (piece === undefined) {
        return [];
      }
      const aligned = { section, text: clause.text, piece };
      return isOption && canPrintOnOptionSide(piece) ? [aligned, { ...aligned, section: OPTION.value }] : [aligned];
    });
  });
}

function isArtsDigivolve({ kind, text }: CardTextClause): boolean {
  return kind === KEYWORD.value && getKeywordName(text) === "artsdigivolve";
}

function canPrintOnOptionSide({ effects }: ScriptPiece): boolean {
  return effects.length > 0 && effects.every(isOptionSideEffect) && !placesItself.test(JSON.stringify(effects));
}

function pairSection({ clauses, effects }: SectionParams): Pairs {
  const pairs = pairTimedClauses({ clauses, effects });
  const pairedEffects = new Set([...pairs.values()].flat());
  const unpaired = effects.filter((effect) => !pairedEffects.has(effect));
  const keywordParts = unpaired
    .filter(isKeywordEffect)
    .flatMap((effect) => (effect.keywords ?? []).map((keyword) => ({ ...effect, keywords: [keyword] })));
  for (const clause of clauses.filter(({ kind }) => kind === KEYWORD.value)) {
    const amount = /[+-]?\d+/.exec(clause.text)?.[0];
    const index = keywordParts.findIndex(({ keywords: [keyword] }) => {
      const hasSameAmount = keyword?.amount === undefined || keyword.amount === Number(amount);
      return hasSameAmount && getKeywordName(keyword?.keyword ?? "") === getKeywordName(clause.text);
    });
    if (index >= 0) {
      pairs.set(clause, keywordParts.splice(index, 1));
    }
  }
  const leftoverKeywords = new Set(
    keywordParts.flatMap(({ keywords }) => keywords.map(({ keyword }) => getKeywordName(keyword))),
  );
  for (const name of leftoverKeywords) {
    const printed = clauses.filter(({ text }) => listKeywordNames(text).includes(name));
    if (printed.length === 0) {
      return new Map();
    }
    for (const clause of printed) {
      pairs.delete(clause);
    }
  }
  const untimedClauses = clauses.filter(({ kind }) => kind === UNTIMED.value);
  const untimedEffects = unpaired.filter((effect) => !isKeywordEffect(effect));
  if (untimedEffects.length === 0) {
    return pairs;
  }
  if (untimedClauses.length !== untimedEffects.length) {
    return withoutOwners({ pairs, clauses, effects: untimedEffects });
  }
  for (const [position, clause] of untimedClauses.entries()) {
    pairs.set(clause, untimedEffects.slice(position, position + 1));
  }
  return pairs;
}

type OwnerParams = SectionParams & { pairs: Pairs };

function withoutOwners({ pairs, clauses, effects }: OwnerParams): Pairs {
  const owners = effects.map((effect) => clauses.filter((clause) => mentionsEffect({ clause, effect })));
  if (owners.some((found) => found.length === 0)) {
    return new Map();
  }
  const owning = new Set(owners.flat());
  return new Map([...pairs].filter(([clause]) => !owning.has(clause)));
}

function mentionsEffect({ clause, effect }: { clause: CardTextClause; effect: CardEffect }): boolean {
  const text = normalizeClauseText(clause.text).toLowerCase();
  const label = PRINTED_TIMING_LABELS[effect.trigger]?.toLowerCase();
  const body = text.replace(/^(?:\[[^\]]*\]\s*)+/, "");
  const proses = listScriptLeaves({ value: effect }).flatMap(({ key, value }) =>
    scriptProseKeys.has(key) && typeof value === "string" ? normalizeClauseText(value).toLowerCase() : [],
  );
  return (
    (label !== undefined && body.includes(`[${label}]`)) || proses.some((prose) => prose !== "" && text.includes(prose))
  );
}

function listKeywordNames(text: string): string[] {
  return (text.match(/[<＜][^<>＜＞]*[>＞]/g) ?? []).map(getKeywordName);
}

function pairTimedClauses({ clauses, effects }: SectionParams): Pairs {
  const timed = clauses.filter(({ kind }) => kind === TIMED.value);
  const pairs: Pairs = new Map();
  for (const clause of timed) {
    const paired = listClauseTimings(clause.labels).map((timing) => {
      const siblings = timed.filter(({ labels }) => listClauseTimings(labels).includes(timing));
      const candidates = effects.filter((effect) => !isKeywordEffect(effect) && getEffectTiming(effect) === timing);
      return siblings.length === candidates.length ? candidates[siblings.indexOf(clause)] : undefined;
    });
    const found = paired.filter((effect) => effect !== undefined);
    if (found.length === paired.length) {
      pairs.set(clause, found);
    }
  }
  return pairs;
}

function pairDigivolutions({
  clauses,
  requirements,
}: {
  clauses: readonly CardTextClause[];
  requirements: readonly DigivolutionRequirement[];
}): [CardTextClause, DigivolutionRequirement[]][] {
  const digivolutions = clauses.filter(({ kind }) => kind === DIGIVOLUTION.value);
  const [only] = digivolutions;
  if (only !== undefined && digivolutions.length === 1 && requirements.length > 0) {
    return [[only, [...requirements]]];
  }
  return digivolutions.length === requirements.length
    ? digivolutions.map((clause, index) => [clause, requirements.slice(index, index + 1)])
    : [];
}

function isKeywordEffect({ trigger, actions, keywords = [] }: CardEffect): boolean {
  return trigger === "Static" && actions.length === 0 && keywords.length > 0;
}
