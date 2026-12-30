import { customCardEvoRingMetrics } from "@/customCards/face/customCardEvoRingMetrics";

export function getEvoCostsMinHeight(count: number): number {
  const { size, step, scaleMin } = customCardEvoRingMetrics;
  return count === 0 ? 0 : (size + step * (count - 1)) * scaleMin;
}
