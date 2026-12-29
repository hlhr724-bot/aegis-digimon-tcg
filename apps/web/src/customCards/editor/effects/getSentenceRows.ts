import type {
  CustomScriptSuggestion,
  SuggestedClause,
} from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { validateCustomScriptText } from "@aegis/shared/customCards/script/validateCustomScriptText";
import { readCustomScript } from "@aegis/shared/customCards/script/readCustomScript";
import type { CardEffect, CompiledCard } from "@aegis/shared/effects/ir/card";
import { getEffectSection } from "@/customCards/editor/effects/getEffectSection";
import { hasScriptBehavior } from "@/customCards/editor/effects/hasScriptBehavior";

export type SentenceRow = {
  clause: SuggestedClause;
  effectIndexes: number[];
  suggestedEffects: readonly CardEffect[];
  isUnderstood: boolean;
  isUnfinished: boolean;
  isPrintedOnly: boolean;
  missingDetails?: CompiledCard;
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

function hasCardDetails(card: CompiledCard | undefined): card is CompiledCard {
  return card !== undefined && readCustomScript(card).cardDetails.length > 0;
}

function listRows({ suggestion, script }: Omit<Params, "isDual">): SentenceRow[] {
  const suggestedCard = getSuggestedCard(suggestion);
  const suggestedEffects = suggestedCard?.effects ?? [];
  const missingDetails = hasCardDetails(suggestedCard) && !hasCardDetails(script) ? suggestedCard : undefined;
  let firstIndex = 0;
  return (suggestion?.clauses ?? []).map((clause) => {
    const effects = suggestedEffects.slice(firstIndex, firstIndex + clause.effectCount);
    firstIndex += clause.effectCount;
    return {
      clause,
      effectIndexes: [],
      suggestedEffects: effects,
      isUnderstood: UNDERSTOOD_MATCHES.has(clause.match),
      isUnfinished: false,
      isPrintedOnly: script?.printedOnly?.includes(clause.text) === true,
      ...(clause.effectCount === 0 && { missingDetails }),
    };
  });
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

export function getSentenceRows({ suggestion, script, isDual = false }: Params): SectionRows[] {
  const allRows = listRows({ suggestion, script });
  const effects = script?.effects ?? [];
  return Object.values(CustomTextSection).map(({ value: section }) => {
    const rows = allRows.filter(({ clause }) => clause.section === section);
    const indexes = effects.flatMap((effect, index) =>
      getEffectSection({ effect, isDual }) === section ? [index] : [],
    );
    const unusedSuggestions = rows.flatMap((row) => row.suggestedEffects.map((effect) => ({ row, effect })));
    const unplaced = indexes.filter((index) => {
      const effect = effects[index];
      const matchingRows = rows.filter(({ clause }) => clause.text === effect?.description);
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
      const row = findRowWithRoom({ rows, effect: effects[index] });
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
