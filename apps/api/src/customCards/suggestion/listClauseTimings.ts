import { formatTiming } from "#api/customCards/suggestion/formatTiming";
import { placeFlags } from "#api/customCards/suggestion/placeFlags";

const placeLabels: ReadonlySet<string> = new Set(placeFlags.map(([label]) => label));

export function listClauseTimings(labels: readonly string[]): string[] {
  const timings = labels.filter((label) => !placeLabels.has(label));
  const places = labels.filter((label) => placeLabels.has(label));
  if (timings.length > 0) {
    return timings.map((label) => formatTiming({ label, places }));
  }
  return [formatTiming({ label: places.at(-1) ?? "", places: places.slice(0, -1) })];
}
