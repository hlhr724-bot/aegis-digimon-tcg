import { canonicalizeScript } from "#api/customCards/suggestion/canonicalizeScript";
import { listScriptLeaves } from "#api/customCards/suggestion/listScriptLeaves";
import type { ScriptLeaf } from "#api/customCards/suggestion/ScriptLeaf";

export function listScriptRules(script: unknown): ScriptLeaf[] {
  return listScriptLeaves({ value: canonicalizeScript(script) });
}
