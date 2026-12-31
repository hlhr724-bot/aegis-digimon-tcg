type Fields = Record<string, unknown>;
type Params = { value: unknown; path?: string };

const repeatableKeys: ReadonlySet<string> = new Set(["actions", "options", "condition", "cost"]);
const sideKeys: ReadonlySet<string> = new Set(["controller", "controllerDefault"]);

export function listRepeatedParts({ value, path = "" }: Params): Map<string, string> {
  const firstPathByPart = new Map<string, string>();
  const repeated = new Map<string, string>();

  function visit(part: { value: unknown; path: string; isRepeatable: boolean }): void {
    if (typeof part.value !== "object" || part.value === null) {
      return;
    }
    if (part.isRepeatable) {
      const key = JSON.stringify(part.value, (field, child: unknown) => (sideKeys.has(field) ? undefined : child));
      const firstPath = firstPathByPart.get(key);
      if (firstPath !== undefined) {
        repeated.set(part.path, firstPath);
        return;
      }
      firstPathByPart.set(key, part.path);
    }
    const isList = Array.isArray(part.value);
    for (const [key, child] of Object.entries(part.value as Fields)) {
      const isRepeatable = isList ? isStep(child) : repeatableKeys.has(key);
      visit({ value: child, path: `${part.path}/${key}`, isRepeatable });
    }
  }

  visit({ value, path, isRepeatable: false });
  return repeated;
}

function isStep(value: unknown): boolean {
  return typeof value === "object" && value !== null && "kind" in value && typeof value.kind === "string";
}
