import type { ScriptLeaf } from "#api/customCards/suggestion/ScriptLeaf";

type Params = { value: unknown; key?: string; path?: string };

export function listScriptLeaves({ value, key = "", path = "" }: Params): ScriptLeaf[] {
  if (typeof value !== "object" || value === null) {
    return [{ key, path, value: value as ScriptLeaf["value"] }];
  }
  return Object.entries(value).flatMap(([childKey, child]) =>
    listScriptLeaves({ value: child, key: Array.isArray(value) ? key : childKey, path: `${path}/${childKey}` }),
  );
}
