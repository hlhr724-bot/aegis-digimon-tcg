import { formatCustomScript } from "@aegis/shared/customCards/script/formatCustomScript";
import { scriptRequirementKeys } from "@aegis/shared/customCards/ScriptRequirementKey";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { changeScriptText } from "@/customCards/editor/draft/changeScriptText";
import type { ScriptDraft, PrintedChange } from "@/customCards/editor/draft/ScriptDraft";
import { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";
import type { SentenceRow } from "@/customCards/editor/effects/getSentenceRows";
import { hasScriptBehavior } from "@/customCards/editor/effects/hasScriptBehavior";

type Params = {
  script: ScriptDraft;
  rows: readonly SentenceRow[];
  removed: readonly SentenceRow[];
  printedChanges?: readonly PrintedChange[];
};

export function removeSentenceRows({ script, rows, removed, printedChanges }: Params): ScriptDraft | undefined {
  if (script.origin === ScriptOrigin.SUGGESTION.value || !script.validation?.isValid) {
    return undefined;
  }
  const current = script.validation.script;
  const indexes = new Set(removed.flatMap((row) => row.effectIndexes));
  const ranges = removed.flatMap((row) => [
    ...row.requirements,
    ...(row.missingDetails ?? []).map(({ key, start, remove }) => ({ key, start, count: remove })),
  ]);
  if (!indexes.size && !ranges.some(({ count }) => count > 0) && !removed.some((row) => row.isPrintedOnly)) {
    return undefined;
  }
  const printedOnlyClauses = rows.flatMap((row) => {
    if (!row.isPrintedOnly || removed.includes(row)) {
      return [];
    }
    const { section, text, occurrence } = row.location;
    const earlier = removed.filter(
      ({ location }) => location.section === section && location.text === text && location.occurrence < occurrence,
    );
    return [{ section, text, occurrence: occurrence - earlier.length }];
  });
  const remaining: CompiledCard = {
    ...current,
    printedOnly: undefined,
    printedOnlyClauses: printedOnlyClauses.length ? printedOnlyClauses : undefined,
    effects: current.effects.filter((_, index) => !indexes.has(index)),
  };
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
  const isEmpty = remaining.effects.length === 0 && !hasScriptBehavior(remaining);
  return changeScriptText({
    script,
    printedChanges,
    text: isEmpty ? "" : formatCustomScript(remaining),
    origin: isEmpty ? ScriptOrigin.SUGGESTION.value : ScriptOrigin.AUTHOR.value,
  });
}
