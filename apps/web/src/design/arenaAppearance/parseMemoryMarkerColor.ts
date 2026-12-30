export function parseMemoryMarkerColor(value: unknown): string | undefined {
  if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) {
    return undefined;
  }
  return value.toLowerCase();
}
