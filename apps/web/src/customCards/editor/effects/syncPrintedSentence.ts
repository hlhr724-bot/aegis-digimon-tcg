import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import type {
  CustomScriptSuggestion,
  SuggestedClause,
} from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { customScriptLimits } from "@aegis/shared/customCards/script/customScriptLimits";
import { formatCustomScript } from "@aegis/shared/customCards/script/formatCustomScript";
import { validateCustomScriptText } from "@aegis/shared/customCards/script/validateCustomScriptText";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { getPrintedTextKey } from "@/customCards/editor/draft/getPrintedTextKey";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";
import type { PrintedChange, ScriptReading } from "@/customCards/editor/draft/ScriptDraft";
import { getEffectSection } from "@/customCards/editor/effects/getEffectSection";
import type { SentenceRow } from "@/customCards/editor/effects/getSentenceRows";
import { printEditedEffect } from "@/customCards/editor/effects/printEditedEffect";
import { replaceClauseText } from "@/customCards/editor/effects/replaceClauseText";

type Params = {
  facts: CustomCardFacts;
  textKey: PrintedChange["textKey"];
  suggestion: CustomScriptSuggestion;
  row: SentenceRow;
  previousClauses: string[];
  previous: CompiledCard;
  edited: CompiledCard;
  removedIndex?: number;
};

type Result = { text: string; printedChange?: PrintedChange; reading: ScriptReading };
type ReadingParams = { suggestion: CustomScriptSuggestion; clause: SuggestedClause; wording: string };

function updateReading({ suggestion, clause, wording }: ReadingParams): CustomScriptSuggestion {
  const clauses = suggestion.clauses.map((current) =>
    current === clause
      ? {
          section: clause.section,
          text: wording,
          match: CustomClauseMatch.NONE.value,
          effectCount: 0,
          cardIds: [],
          similar: [],
        }
      : current,
  );
  const source = suggestion.script && validateCustomScriptText(suggestion.script);
  if (!clause.effectCount || !source || !source.isValid) {
    return { clauses, script: suggestion.script, isComplete: false };
  }
  const start = suggestion.clauses
    .slice(0, suggestion.clauses.indexOf(clause))
    .reduce((total, line) => total + line.effectCount, 0);
  const effects = source.script.effects.filter((_, index) => index < start || index >= start + clause.effectCount);
  return { clauses, script: formatCustomScript({ ...source.script, effects }), isComplete: false };
}

function printRequirement({ row, previous, edited }: Pick<Params, "row" | "previous" | "edited">): string | undefined {
  for (const { key, start, count } of row.requirements) {
    const original = previous[key]?.slice(start, start + count);
    const changed = edited[key]?.slice(start, start + count);
    if (!original || !changed || original.length !== count || changed.length !== count) {
      continue;
    }
    const costs = original.map((item) => ("cost" in item ? item.cost : undefined));
    const newCosts = changed.map((item) => ("cost" in item ? item.cost : undefined));
    const cost = costs[0];
    const next = newCosts[0];
    if (
      typeof cost !== "number" ||
      typeof next !== "number" ||
      cost === next ||
      !costs.every((value) => value === cost) ||
      !newCosts.every((value) => value === next)
    ) {
      continue;
    }
    const restored = changed.map((item) => ({ ...item, cost }));
    if (JSON.stringify(original) !== JSON.stringify(restored)) {
      return undefined;
    }
    const pattern = /(:\s*cost\s+|^(?:burst |dna )?digivol(?:ve|ution):\s*)(\d+)\b/gi;
    const matches = [...row.clause.text.matchAll(pattern)];
    if (matches.length === 1 && Number(matches[0]?.[2]) === cost) {
      return row.clause.text.replace(pattern, (_, prefix: string) => prefix + String(next));
    }
  }
  return undefined;
}

export function syncPrintedSentence({
  facts,
  textKey,
  suggestion,
  row,
  previousClauses,
  previous,
  edited,
  removedIndex,
}: Params): Result | undefined {
  const before = facts[textKey];
  const { clause, effectIndexes } = row;
  if (!before || row.isPrintedOnly || !suggestion.clauses.includes(clause)) {
    return undefined;
  }
  if (!effectIndexes.length) {
    const wording = printRequirement({ row, previous, edited });
    if (!wording) {
      return undefined;
    }
    const after = replaceClauseText({ text: before, previousClauses, clause: clause.text, wording });
    if (!after || after.length > customCardLimits.cardTextMaxLength) {
      return undefined;
    }
    const text = formatCustomScript(edited);
    const clauses = suggestion.clauses.map((current) => (current === clause ? { ...clause, text: wording } : current));
    return {
      text,
      printedChange: { textKey, before, after },
      reading: {
        textKey: getPrintedTextKey({ ...facts, [textKey]: after }),
        suggestion: { ...suggestion, clauses, script: text },
      },
    };
  }
  const indexes = effectIndexes
    .filter((index) => index !== removedIndex)
    .map((index) => (removedIndex !== undefined && index > removedIndex ? index - 1 : index));
  for (let index = previous.effects.length; index < edited.effects.length; index++) {
    indexes.push(index);
  }
  const isDual = isDualDraft(facts);
  const lines = indexes.map((index) => {
    const effect = edited.effects[index];
    if (!effect || getEffectSection({ effect, isDual }) !== clause.section) {
      return undefined;
    }
    return printEditedEffect({
      original: clause.text,
      previous: effectIndexes.length === 1 && indexes.length === 1 ? previous.effects[index] : undefined,
      effect,
    });
  });
  if (!lines.length || lines.some((line) => !line)) {
    return undefined;
  }
  const wording = lines.join("\n");
  const after = replaceClauseText({ text: before, previousClauses, clause: clause.text, wording });
  if (after === before) {
    return { text: formatCustomScript(edited), reading: { textKey: getPrintedTextKey(facts), suggestion } };
  }
  if (
    !after ||
    after.length > customCardLimits.cardTextMaxLength ||
    wording.length > customScriptLimits.proseMaxLength
  ) {
    return undefined;
  }
  const effects = edited.effects.map((effect, index) =>
    indexes.includes(index) ? { ...effect, description: wording } : effect,
  );
  const text = formatCustomScript({ ...edited, effects });
  if (!validateCustomScriptText(text).isValid) {
    return undefined;
  }
  return {
    text,
    printedChange: { textKey, before, after },
    reading: {
      textKey: getPrintedTextKey({ ...facts, [textKey]: after }),
      suggestion: updateReading({ suggestion, clause, wording }),
    },
  };
}
