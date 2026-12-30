import type { ScriptLeaf } from "#api/customCards/suggestion/ScriptLeaf";

export function getScriptShape(rules: readonly ScriptLeaf[]): string {
  return rules.map(({ path, value }) => `${path}:${typeof value}`).join("\n");
}
