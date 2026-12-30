import { scriptProseKeys } from "#api/customCards/suggestion/scriptProseKeys";

const ignoredKeys: ReadonlySet<string> = new Set([...scriptProseKeys, "effectKey", "isInherited"]);

export function canonicalizeScript(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeScript);
  }
  if (typeof value !== "object" || value === null) {
    return value;
  }
  const entries = Object.entries(getRecoveryRule(value))
    .filter(([key, child]) => !ignoredKeys.has(key) && !(key === "keywords" && Array.isArray(child) && !child.length))
    .sort(([first], [second]) => (first < second ? -1 : 1))
    .map(([key, child]) => [key, key === "sharedUseKey" ? "shared" : canonicalizeScript(child)] as const);
  return Object.fromEntries(entries);
}

function getRecoveryRule(value: object): object {
  const { kind, op, controller, source, ...others } = value as Record<string, unknown>;
  const isRecovery = kind === "SecurityManipulation" && op === "addTop" && controller === "mine" && source === "deck";
  return isRecovery ? { ...others, kind: "Recover" } : value;
}
