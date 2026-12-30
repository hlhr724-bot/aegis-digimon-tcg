import { formatCustomScript } from "@aegis/shared/customCards/script/formatCustomScript";
import { scriptRequirementKeys } from "@aegis/shared/customCards/ScriptRequirementKey";
import type { CardEffect, CompiledCard } from "@aegis/shared/effects/ir/card";
import { changeScriptText } from "@/customCards/editor/draft/changeScriptText";
import type { ScriptDraft, PrintedChange } from "@/customCards/editor/draft/ScriptDraft";
import { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";
import type { SentenceRow } from "@/customCards/editor/effects/getSentenceRows";
import { hasScriptBehavior } from "@/customCards/editor/effects/hasScriptBehavior";
import { moveSentenceMarks } from "@/customCards/editor/effects/moveSentenceMarks";

type Params = {
  script: ScriptDraft;
  rows: readonly SentenceRow[];
  removed: readonly SentenceRow[];
  change?: { row: SentenceRow; text: string; effects?: readonly CardEffect[] };
  printedChanges: readonly PrintedChange[];
};

type RemainingParams = Pick<Params, "removed" | "change"> &
  Pick<CompiledCard, "printedOnlyClauses"> & {
    current: CompiledCard;
  };

function getRemainingScript({ current, removed, change, printedOnlyClauses }: RemainingParams): CompiledCard {
  const indexes = new Set(removed.flatMap((row) => row.effectIndexes));
  const ranges = removed.flatMap((row) => [
    ...row.requirements,
    ...(row.missingDetails ?? []).map(({ key, start, remove }) => ({ key, start, count: remove })),
  ]);
  const effects = current.effects.filter((_, index) => !indexes.has(index));
  effects.splice(Math.min(...indexes), 0, ...(change?.effects ?? []));
  const remaining: CompiledCard = { ...current, printedOnly: undefined, printedOnlyClauses, effects };
  for (const key of scriptRequirementKeys) {
    const groups = ranges.filter((range) => range.key === key);
    if (!groups.length) {
      continue;
    }
    const kept = current[key]?.filter(
      (_, index) => !groups.some(({ start, count }) => index >= start && index < start + count),
    );
    if (kept?.length) {
      Object.assign(remaining, { [key]: kept });
    } else {
      delete remaining[key];
    }
  }
  return remaining;
}

export function updateSentenceRows({ script, rows, removed, change, printedChanges }: Params): ScriptDraft {
  const { printedOnlyClauses, pausedEdits } = moveSentenceMarks({
    rows,
    removed,
    change,
    pausedEdits: script.pausedEdits,
  });
  const current =
    script.origin !== ScriptOrigin.SUGGESTION.value && script.validation?.isValid
      ? script.validation.script
      : undefined;
  const remaining = current && getRemainingScript({ current, removed, change, printedOnlyClauses });
  if (!remaining || formatCustomScript(remaining) === formatCustomScript(current)) {
    return { ...changeScriptText({ script, text: script.text, origin: script.origin, printedChanges }), pausedEdits };
  }
  const isEmpty = remaining.effects.length === 0 && !hasScriptBehavior(remaining);
  const updated = changeScriptText({
    script,
    printedChanges,
    text: isEmpty ? "" : formatCustomScript(remaining),
    origin: isEmpty ? ScriptOrigin.SUGGESTION.value : ScriptOrigin.AUTHOR.value,
  });
  return { ...updated, pausedEdits };
}
