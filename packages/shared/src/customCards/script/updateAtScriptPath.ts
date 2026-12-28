import type { CustomScriptPath } from "#shared/customCards/script/CustomScriptProblem";

type Update = (current: unknown) => unknown;

type Params = { value: unknown; path: CustomScriptPath; update: Update };

export function updateAtScriptPath({ value, path, update }: Params): { isFound: boolean; value: unknown } {
  const [key, ...rest] = path;
  if (key === undefined) {
    return { isFound: true, value: update(value) };
  }
  if (Array.isArray(value)) {
    if (typeof key !== "number" || !Number.isInteger(key) || key < 0 || key >= value.length) {
      return { isFound: false, value };
    }
    const child = updateAtScriptPath({ value: value[key], path: rest, update });
    return { isFound: child.isFound, value: value.map((item: unknown, index) => (index === key ? child.value : item)) };
  }
  if (typeof value !== "object" || value === null || typeof key !== "string") {
    return { isFound: false, value };
  }
  const current = Object.hasOwn(value, key) ? (value as Record<string, unknown>)[key] : undefined;
  if (current === undefined && rest.length > 0) {
    return { isFound: false, value };
  }
  const child = updateAtScriptPath({ value: current, path: rest, update });
  if (child.value !== undefined) {
    return { isFound: child.isFound, value: { ...value, [key]: child.value } };
  }
  return { isFound: child.isFound, value: Object.fromEntries(Object.entries(value).filter(([name]) => name !== key)) };
}
