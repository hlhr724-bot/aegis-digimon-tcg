import type {
  CustomScriptSuggestion,
  SuggestedClause,
} from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { isFaceUpSecurityEffect } from "@aegis/shared/customCards/isFaceUpSecurityEffect";
import { isFaceUpSecuritySentence } from "@aegis/shared/customCards/isFaceUpSecuritySentence";
import { validateCustomScriptText } from "@aegis/shared/customCards/script/validateCustomScriptText";
import {
  bindSentenceRequirements,
  type MissingRequirement,
  type RequirementRange,
} from "@/customCards/editor/effects/bindSentenceRequirements";
import type { PrintedOnlyClause } from "@aegis/shared/customCards/PrintedOnlyClause";
import type { CardEffect, CompiledCard } from "@aegis/shared/effects/ir/card";
import { getEffectSection } from "@/customCards/editor/effects/getEffectSection";
import { isMainSecuritySentence } from "@/customCards/editor/effects/isMainSecuritySentence";
import { hasScriptBehavior } from "@/customCards/editor/effects/hasScriptBehavior";

export type SentenceRow = {
  location: PrintedOnlyClause;
  requirements: RequirementRange[];
  clause: SuggestedClause;
  effectIndexes: number[];
  suggestedEffects: readonly CardEffect[];
  isUnderstood: boolean;
  isUnfinished: boolean;
  isPrintedOnly: boolean;
  missingDetails?: MissingRequirement[];
};

export type SectionRows = { section: CustomTextSection; rows: SentenceRow[]; otherEffectIndexes: number[] };

type Params = { suggestion?: CustomScriptSuggestion; script?: CompiledCard; isDual?: boolean };

const UNDERSTOOD_MATCHES: ReadonlySet<CustomClauseMatch> = new Set(
  Object.values(CustomClauseMatch)
    .filter(({ hasScript }) => hasScript)
    .map(({ value }) => value),
);

function getSuggestedCard(suggestion: CustomScriptSuggestion | undefined): CompiledCard | undefined {
  const validation = suggestion?.script ? validateCustomScriptText(suggestion.script) : undefined;
  return validation?.isValid ? validation.script : undefined;
}

function listRows({ suggestion, script }: Omit<Params, "isDual">): SentenceRow[] {
  const suggestedCard = getSuggestedCard(suggestion);
  const suggestedEffects = suggestedCard?.effects ?? [];
  const legacy = new Set(script?.printedOnly);
  const occurrences = new Map<string, number>();
  let firstIndex = 0;
  const rows: SentenceRow[] = (suggestion?.clauses ?? []).map((clause) => {
    const effects = suggestedEffects.slice(firstIndex, firstIndex + clause.effectCount);
    firstIndex += clause.effectCount;
    const id = JSON.stringify([clause.section, clause.text]);
    const occurrence = occurrences.get(id) ?? 0;
    occurrences.set(id, occurrence + 1);
    const location = { section: clause.section, text: clause.text, occurrence };
    const isPrintedOnly =
      legacy.delete(clause.text) ||
      script?.printedOnlyClauses?.some(
        (entry) => entry.section === clause.section && entry.text === clause.text && entry.occurrence === occurrence,
      ) === true;
    const isUnderstood = UNDERSTOOD_MATCHES.has(clause.match);
    return {
      clause,
      location,
      requirements: [],
      effectIndexes: [],
      suggestedEffects: effects,
      isUnderstood,
      isUnfinished: false,
      isPrintedOnly,
    };
  });
  bindSentenceRequirements({ rows, suggestedCard, script });
  return rows;
}

function isSameEffect(first: CardEffect | undefined, second: CardEffect): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

type PlacementParams = { rows: readonly SentenceRow[]; effect?: CardEffect };

function findRowWithRoom({ rows, effect }: PlacementParams): SentenceRow | undefined {
  const available = rows.filter(
    ({ effectIndexes, suggestedEffects, isUnderstood, isPrintedOnly }) =>
      !isPrintedOnly && (isUnderstood ? effectIndexes.length < suggestedEffects.length : effectIndexes.length === 0),
  );
  return (
    available.find((row) => row.suggestedEffects.some(({ trigger }) => trigger === effect?.trigger)) ?? available[0]
  );
}

function isSameSecurityKind({ clause, effect }: { clause: SuggestedClause; effect: CardEffect }): boolean {
  const isFaceUp = isFaceUpSecuritySentence(clause.text);
  const isCheck = !isFaceUp && isMainSecuritySentence(clause);
  return isFaceUp === isFaceUpSecurityEffect(effect) && isCheck === (effect.trigger === "Security");
}

export function getSentenceRows({ suggestion, script, isDual = false }: Params): SectionRows[] {
  const allRows = listRows({ suggestion, script });
  const effects = script?.effects ?? [];
  const isSecurityInMainText =
    allRows.some(({ clause }) => isMainSecuritySentence(clause) && !isFaceUpSecuritySentence(clause.text)) &&
    !allRows.some(({ clause }) => clause.section === CustomTextSection.SECURITY.value);
  const faceUpSections = new Set(
    allRows.filter(({ clause }) => isFaceUpSecuritySentence(clause.text)).map(({ clause }) => clause.section),
  );
  const isFaceUpInSecurityText =
    faceUpSections.has(CustomTextSection.SECURITY.value) && !faceUpSections.has(CustomTextSection.EFFECT.value);
  return Object.values(CustomTextSection).map(({ value: section }) => {
    const rows = allRows.filter(({ clause }) => clause.section === section);
    const indexes = effects.flatMap((effect, index) =>
      getEffectSection({ effect, isDual, isSecurityInMainText, isFaceUpInSecurityText }) === section ? [index] : [],
    );
    const unusedSuggestions = rows
      .filter((row) => !row.isPrintedOnly)
      .flatMap((row) => row.suggestedEffects.map((effect) => ({ row, effect })));
    const unplaced = indexes.filter((index) => {
      const effect = effects[index];
      const matchingRows = rows.filter(
        ({ clause, isPrintedOnly }) => !isPrintedOnly && clause.text === effect?.description,
      );
      const writtenFor = findRowWithRoom({ rows: matchingRows }) ?? matchingRows[0];
      const suggestionIndex = unusedSuggestions.findIndex((suggested) =>
        writtenFor ? suggested.row === writtenFor : isSameEffect(effect, suggested.effect),
      );
      const row = writtenFor ?? unusedSuggestions[suggestionIndex]?.row;
      if (suggestionIndex >= 0) {
        unusedSuggestions.splice(suggestionIndex, 1);
      }
      row?.effectIndexes.push(index);
      return row === undefined;
    });
    const otherEffectIndexes = unplaced.filter((index) => {
      const effect = effects[index];
      const row = findRowWithRoom({
        rows:
          effect && section === CustomTextSection.EFFECT.value
            ? rows.filter(({ clause }) => isSameSecurityKind({ clause, effect }))
            : rows,
        effect,
      });
      row?.effectIndexes.push(index);
      return row === undefined;
    });
    rows.forEach((row) => {
      row.effectIndexes.sort((first, second) => first - second);
      row.isUnfinished = row.effectIndexes.some((index) => {
        const effect = effects[index];
        return effect !== undefined && !hasScriptBehavior({ coverage: "full", residual: [], effects: [effect] });
      });
    });
    return { section, rows, otherEffectIndexes };
  });
}
