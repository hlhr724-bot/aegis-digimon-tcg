import { customCardEvoRingMetrics } from "@/customCards/face/customCardEvoRingMetrics";

type Params = { count: number; height: number };

export function getEvoCostsScale({ count, height }: Params): number {
  const { size, step, scaleMin } = customCardEvoRingMetrics;
  return Math.min(1, Math.max(scaleMin, height / (size + step * (count - 1))));
}
