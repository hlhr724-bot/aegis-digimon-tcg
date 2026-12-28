import { validateCustomScriptText } from "#shared/customCards/script/validateCustomScriptText";
import type { CompiledCard } from "#shared/effects/ir/card";

export function readCustomScriptText(text: string | null): CompiledCard | null {
  const validation = text === null ? undefined : validateCustomScriptText(text);
  return validation?.isValid ? validation.script : null;
}
