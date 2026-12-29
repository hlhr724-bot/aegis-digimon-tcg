import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { CustomScriptSuggestion } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { formatCustomScript } from "@aegis/shared/customCards/script/formatCustomScript";
import { changeScriptText } from "@/customCards/editor/draft/changeScriptText";
import type { ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";
import { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";
import { getSentenceRows, type SentenceRow } from "@/customCards/editor/effects/getSentenceRows";
import { removeSentenceRows } from "@/customCards/editor/effects/removeSentenceRows";

type Params = {
  script: ScriptDraft;
  suggestion: CustomScriptSuggestion;
  previous?: CustomScriptSuggestion;
  facts?: CustomCardFacts;
};

type Comparison = { rows: SentenceRow[]; next: SentenceRow[] };
type SentenceChange = { row: SentenceRow; replacement: SentenceRow };

function getSingleChange({ rows, next }: Comparison) {
  if (rows.length !== next.length) {
    return undefined;
  }
  let change: SentenceChange | undefined;
  for (const [index, row] of rows.entries()) {
    const replacement = next[index]!;
    if (replacement.location.section !== row.location.section) {
      return undefined;
    }
    if (replacement.location.text !== row.location.text) {
      if (change) {
        return undefined;
      }
      change = { row, replacement };
    }
  }
  return change;
}

function reconcileTextEdit({ script, suggestion, previous, facts }: Params): ScriptDraft {
  const before = script.beforeTextEdit;
  if (!before || !facts || !previous) {
    return script;
  }
  const printedChanges = Object.values(CustomTextSection).flatMap(({ textKey }) =>
    before[textKey] === facts[textKey] ? [] : [{ textKey, before: before[textKey] ?? "", after: facts[textKey] ?? "" }],
  );
  if (script.origin === ScriptOrigin.SUGGESTION.value) {
    return changeScriptText({ script, text: script.text, origin: script.origin, printedChanges });
  }
  const current = script.validation?.isValid ? script.validation.script : undefined;
  const rows = getSentenceRows({
    script: current,
    suggestion: previous,
    isDual: isDualDraft(before),
  }).flatMap((section) => section.rows);
  const remaining = new Map<string, number>();
  for (const { section, text } of suggestion.clauses) {
    const key = JSON.stringify([section, text]);
    remaining.set(key, (remaining.get(key) ?? 0) + 1);
  }
  const removed = rows.filter(
    ({ location: { section, text, occurrence } }) =>
      (remaining.get(JSON.stringify([section, text])) ?? 0) <= occurrence,
  );
  const change =
    current && removed.length === 1
      ? getSingleChange({
          rows,
          next: getSentenceRows({ suggestion, isDual: isDualDraft(facts) }).flatMap((section) => section.rows),
        })
      : undefined;
  if (current && change) {
    const { row, replacement } = change;
    const first = row.effectIndexes[0];
    if (
      first !== undefined &&
      row.effectIndexes.length < current.effects.length &&
      !row.requirements.length &&
      !row.missingDetails &&
      replacement.suggestedEffects.length
    ) {
      const effects = current.effects.filter((_, index) => !row.effectIndexes.includes(index));
      effects.splice(first, 0, ...replacement.suggestedEffects);
      return changeScriptText({
        script,
        text: formatCustomScript({ ...current, effects }),
        origin: ScriptOrigin.AUTHOR.value,
        printedChanges,
      });
    }
  }
  const updated = removeSentenceRows({ script, rows, removed: change ? [change.row] : removed, printedChanges });
  return updated ?? changeScriptText({ script, text: script.text, origin: script.origin, printedChanges });
}

export function adoptSuggestion(params: Params): ScriptDraft {
  const { suggestion } = params;
  const script = reconcileTextEdit(params);
  const isAuthorWork = script.text !== "" && script.origin !== ScriptOrigin.SUGGESTION.value;
  const text = suggestion.isComplete ? (suggestion.script ?? "") : "";
  if (script.isKeptManual || isAuthorWork || text === script.text) {
    return script;
  }
  const { history } = script;
  return { ...changeScriptText({ script, text, origin: ScriptOrigin.SUGGESTION.value }), history };
}
