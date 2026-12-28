import { scriptProseKeys } from "#api/customCards/suggestion/scriptProseKeys";

const ignoredKeys: ReadonlySet<string> = new Set([...scriptProseKeys, "effectKey", "isInherited"]);

export function canonicalizeScript(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeScript);
  }
  if (typeof value !== "object" || value === null) {
    return value;
  }
  const entries = Object.entries(value)
    .filter(([key, child]) => !ignoredKeys.has(key) && !(key === "keywords" && Array.isArray(child) && !child.length))
    .sort(([first], [second]) => (first < second ? -1 : 1))
    .map(([key, child]) => [key, key === "sharedUseKey" ? "shared" : canonicalizeScript(child)] as const);
  return Object.fromEntries(entries);
}
