import type { CustomSetCard } from "#shared/customCards/CustomSetContracts";
import { hasCustomScriptForTexts } from "#shared/customCards/hasCustomScriptForTexts";
import type { CompiledCard } from "#shared/effects/ir/card";

type Params = Pick<CustomSetCard, "facts" | "script" | "scriptProblems">;

export function isScriptedCustomCard({ facts, script, scriptProblems }: Params): boolean {
  return (
    scriptProblems.length === 0 &&
    hasCustomScriptForTexts({ texts: facts, script: script === null ? null : (JSON.parse(script) as CompiledCard) })
  );
}
