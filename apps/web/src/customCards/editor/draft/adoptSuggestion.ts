import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { CustomScriptSuggestion } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { changeScriptText } from "@/customCards/editor/draft/changeScriptText";
import type { ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";
import { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";
import { getSentenceRows } from "@/customCards/editor/effects/getSentenceRows";
import { removeSentenceRows } from "@/customCards/editor/effects/removeSentenceRows";

type Params = {
  script: ScriptDraft;
  suggestion: CustomScriptSuggestion;
  previous?: CustomScriptSuggestion;
  facts?: CustomCardFacts;
};

function reconcileTextEdit({ script, suggestion, previous, facts }: Params): ScriptDraft {
  const before = script.beforeTextEdit;
  if (!before || !facts || !previous || !script.validation?.isValid) {
    return script;
  }
  const rows = getSentenceRows({
    script: script.validation.script,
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
  const printedChanges = Object.values(CustomTextSection).flatMap(({ textKey }) =>
    before[textKey] === facts[textKey] ? [] : [{ textKey, before: before[textKey] ?? "", after: facts[textKey] ?? "" }],
  );
  const updated = removeSentenceRows({ script, rows, removed, printedChanges });
  return updated ?? { ...script, beforeTextEdit: undefined };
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
