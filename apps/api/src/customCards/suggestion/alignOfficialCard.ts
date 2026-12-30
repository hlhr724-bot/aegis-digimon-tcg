import type { CardDefinition } from "@aegis/shared/cards/types";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { isOptionSideEffect } from "@aegis/shared/customCards/isOptionSideEffect";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import { PRINTED_TIMING_LABELS } from "@aegis/shared/effects/printedClauses";
import type { DigivolutionRequirement } from "@aegis/shared/effects/ir/requirements/digivolve";
import { CardKind } from "@aegis/shared/schema/enums";
import type { CardTextClause } from "#api/customCards/suggestion/CardTextClause";
import { CardTextClauseKind } from "#api/customCards/suggestion/CardTextClauseKind";
import { getKeywordName } from "#api/customCards/suggestion/getKeywordName";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { splitCardText } from "#api/customCards/suggestion/splitCardText";

type Params = {
  definition: Pick<
    CardDefinition,
    "effectText" | "inheritedEffectText" | "securityEffectText" | "optionEffect" | "linkEffect"
  > &
    Partial<Pick<CardDefinition, "kinds" | "isDualCard">>;
  effects: readonly CardEffect[];
  digivolutionRequirement?: readonly DigivolutionRequirement[];
};
type AlignedClause = { section: CustomTextSection; text: string; piece: ScriptPiece };
type SectionParams = { clauses: readonly CardTextClause[]; effects: readonly CardEffect[] };
type Pairs = Map<CardTextClause, CardEffect[]>;

const { EFFECT, INHERITED, SECURITY, OPTION, LINK } = CustomTextSection;
const { TIMED, UNTIMED, KEYWORD, DIGIVOLUTION } = CardTextClauseKind;
const placeFlags = [
  ["Hand", "isFromHand"],
  ["Trash", "isFromTrash"],
  ["Breeding", "isBreeding"],
  ["Security", "isSecurity"],
] as const;
const placesItself = /"(?:PlaceInBattleAreaSelf|Delay)"/;
const placeLabels: ReadonlySet<string> = new Set(placeFlags.map(([label]) => label));

export function alignOfficialCard({ definition, effects, digivolutionRequirement = [] }: Params): AlignedClause[] {
  const isOption = definition.isDualCard !== true && definition.kinds?.includes(CardKind.Option) === true;
  const securityClauses = splitCardText(definition.securityEffectText ?? "");
  const securityLabels = new Set(securityClauses.flatMap(({ labels }) => labels));
  const sectionOf = (effect: CardEffect): CustomTextSection => {
    if (effect.isInherited) {
      return INHERITED.value;
    }
    if (effect.isLinked) {
      return LINK.value;
    }
    if (definition.isDualCard && isOptionSideEffect(effect)) {
      return OPTION.value;
    }
    const label = PRINTED_TIMING_LABELS[effect.trigger];
    return effect.isSecurity && label !== undefined && securityLabels.has(label) ? SECURITY.value : EFFECT.value;
  };
  const clausesBySection = {
    [EFFECT.value]: splitCardText(definition.effectText ?? ""),
    [INHERITED.value]: splitCardText(definition.inheritedEffectText ?? ""),
    [SECURITY.value]: securityClauses,
    [OPTION.value]: splitCardText(definition.optionEffect ?? ""),
    [LINK.value]: splitCardText(definition.linkEffect ?? ""),
  };
  return Object.values(CustomTextSection).flatMap(({ value: section }) => {
    const clauses = clausesBySection[section];
    const sectionEffects = effects.filter((effect) => sectionOf(effect) === section);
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
  const untimedClauses = clauses.filter(({ kind }) => kind === UNTIMED.value);
  const untimedEffects = unpaired.filter((effect) => !isKeywordEffect(effect));
  const [untimedClause] = untimedClauses;
  const [untimedEffect] = untimedEffects;
  if (keywordParts.length > 0) {
    return new Map();
  }
  if (untimedEffect === undefined) {
    return pairs;
  }
  if (
    untimedClause === undefined ||
    untimedClauses.length > 1 ||
    untimedEffects.length > 1 ||
    PRINTED_TIMING_LABELS[untimedEffect.trigger] !== undefined
  ) {
    return new Map();
  }
  return pairs.set(untimedClause, [untimedEffect]);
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

function getEffectTiming(effect: CardEffect): string {
  const label = PRINTED_TIMING_LABELS[effect.trigger] ?? "";
  const places = placeFlags.filter(([place, flag]) => effect[flag] === true && place !== label);
  return formatTiming({ label, places: places.map(([place]) => place) });
}

function listClauseTimings(labels: readonly string[]): string[] {
  const timings = labels.filter((label) => !placeLabels.has(label));
  const places = labels.filter((label) => placeLabels.has(label));
  if (timings.length > 0) {
    return timings.map((label) => formatTiming({ label, places }));
  }
  return [formatTiming({ label: places.at(-1) ?? "", places: places.slice(0, -1) })];
}

function formatTiming({ label, places }: { label: string; places: readonly string[] }): string {
  return [label, ...[...places].sort()].join("|");
}
