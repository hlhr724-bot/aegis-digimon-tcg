import type { SeriesState } from "@aegis/shared";

export function isSeriesRunning(series: Pick<SeriesState, "bestOf" | "phase"> | undefined): boolean {
  return !!series && series.bestOf > 1 && series.phase !== "over";
}
