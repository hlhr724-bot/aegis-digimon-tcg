type Params = { label: string; places: readonly string[] };

export function formatTiming({ label, places }: Params): string {
  return [label, ...[...places].sort()].join("|");
}
