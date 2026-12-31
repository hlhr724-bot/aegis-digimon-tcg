import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import type {
  CustomScriptSuggestion,
  SuggestedClause,
} from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { isFaceUpSecuritySentence } from "@aegis/shared/customCards/isFaceUpSecuritySentence";
import { customScriptLimits } from "@aegis/shared/customCards/script/customScriptLimits";
import { formatCustomScript } from "@aegis/shared/customCards/script/formatCustomScript";
import { validateCustomScriptText } from "@aegis/shared/customCards/script/validateCustomScriptText";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { getPrintedTextKey } from "@/customCards/editor/draft/getPrintedTextKey";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";
import type { PrintedChange, ScriptReading } from "@/customCards/editor/draft/ScriptDraft";
import { getEffectSection } from "@/customCards/editor/effects/getEffectSection";
import { isMainSecuritySentence } from "@/customCards/editor/effects/isMainSecuritySentence";
import type { SentenceRow } from "@/customCards/editor/effects/getSentenceRows";
import { moveSentenceMarks } from "@/customCards/editor/effects/moveSentenceMarks";
import { printEditedEffect } from "@/customCards/editor/effects/printEditedEffect";
import { replaceClauseText } from "@/customCards/editor/effects/replaceClauseText";

type Params = {
  facts: CustomCardFacts;
  textKey: PrintedChange["textKey"];
  suggestion: CustomScriptSuggestion;
  row: SentenceRow;
  rows: readonly SentenceRow[];
  previousClauses: string[];
  previous: CompiledCard;
  edited: CompiledCard;
  removedIndex?: number;
};

type PrintedUpdate = { wording: string; script: CompiledCard; suggestion: CustomScriptSuggestion };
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

function printRequirement({ row, previous, edited, suggestion }: Params): PrintedUpdate | undefined {
  const source = suggestion.script && validateCustomScriptText(suggestion.script);
  if (!source || !source.isValid) {
    return undefined;
  }
  for (const { key, start, count, suggestedStart } of row.requirements) {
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
    const pattern =
      /(:\s*cost\s+|\bfor a (?:(?:digivolution|memory) )?cost of\s+|^(?:burst |dna )?digivol(?:ve|ution):\s*)(\d+)\b/gi;
    const matches = [...row.clause.text.matchAll(pattern)];
    if (matches.length === 1 && Number(matches[0]?.[2]) === cost) {
      const wording = row.clause.text.replace(pattern, (_, prefix: string) => prefix + String(next));
      const clauses = suggestion.clauses.map((current) =>
        current === row.clause ? { ...current, text: wording } : current,
      );
      if (suggestedStart === undefined) {
        return { wording, script: edited, suggestion: { ...suggestion, clauses } };
      }
      const items: unknown[] = [...(source.script[key] ?? [])];
      items.splice(suggestedStart, count, ...changed);
      return {
        wording,
        script: edited,
        suggestion: { ...suggestion, clauses, script: formatCustomScript({ ...source.script, [key]: items }) },
      };
    }
  }
  return undefined;
}

function printActions({ row, previous, edited, removedIndex, facts, suggestion }: Params): PrintedUpdate | undefined {
  const { clause, effectIndexes } = row;
  const indexes = effectIndexes
    .filter((index) => index !== removedIndex)
    .map((index) => (removedIndex !== undefined && index > removedIndex ? index - 1 : index));
  for (let index = previous.effects.length; index < edited.effects.length; index++) {
    indexes.push(index);
  }
  const isDual = isDualDraft(facts);
  const isSecurityInMainText = isMainSecuritySentence(clause);
  const isFaceUpInSecurityText =
    clause.section === CustomTextSection.SECURITY.value && isFaceUpSecuritySentence(clause.text);
  const lines = indexes.map((index) => {
    const effect = edited.effects[index];
    if (
      !effect ||
      getEffectSection({ effect, isDual, isSecurityInMainText, isFaceUpInSecurityText }) !== clause.section
    ) {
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
  const effects = edited.effects.map((effect, index) =>
    indexes.includes(index) ? { ...effect, description: wording } : effect,
  );
  return { wording, script: { ...edited, effects }, suggestion: updateReading({ suggestion, clause, wording }) };
}

export function syncPrintedSentence(params: Params): Result | undefined {
  const { facts, textKey, suggestion, row, rows, previousClauses, edited } = params;
  const before = facts[textKey];
  const { clause } = row;
  if (!before || row.isPrintedOnly || !suggestion.clauses.includes(clause)) {
    return undefined;
  }
  const change = row.effectIndexes.length ? printActions(params) : printRequirement(params);
  if (!change) {
    return undefined;
  }
  const { wording } = change;
  const after = replaceClauseText({ text: before, previousClauses, clause: clause.text, wording });
  if (
    !after ||
    after.length > customCardLimits.cardTextMaxLength ||
    wording.length > customScriptLimits.proseMaxLength
  ) {
    return undefined;
  }
  const { printedOnlyClauses } = moveSentenceMarks({ rows, removed: [], change: { row, text: wording } });
  const text = formatCustomScript(
    after === before ? edited : { ...change.script, printedOnly: undefined, printedOnlyClauses },
  );
  if (!validateCustomScriptText(text).isValid) {
    return undefined;
  }
  if (after === before) {
    return { text, reading: { textKey: getPrintedTextKey(facts), suggestion } };
  }
  return {
    text,
    printedChange: { textKey, before, after },
    reading: { textKey: getPrintedTextKey({ ...facts, [textKey]: after }), suggestion: change.suggestion },
  };
}
