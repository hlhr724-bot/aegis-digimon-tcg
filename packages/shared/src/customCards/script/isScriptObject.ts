import type { ScriptObject, ScriptValue } from "#shared/customCards/script/ScriptValue";

export function isScriptObject(value: ScriptValue | undefined): value is ScriptObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
