const PIXEL_COLUMNS = [5, 10, 15, 30] as const;

type GrandEntrancePixelFrameParams = { elapsed: number; build: number; resolve: number };

export type GrandEntrancePixelFrame = { columns: number; filled: number; scan: number };

export function getGrandEntrancePixelFrame({
  elapsed,
  build,
  resolve,
}: GrandEntrancePixelFrameParams): GrandEntrancePixelFrame {
  if (elapsed < build) {
    return { columns: PIXEL_COLUMNS[0], filled: Math.max(0, elapsed) / build, scan: 0 };
  }
  const scan = resolve > 0 ? Math.min(1, (elapsed - build) / resolve) : 1;
  const sharper = PIXEL_COLUMNS.length - 1;
  return { columns: PIXEL_COLUMNS[Math.min(sharper, 1 + Math.floor(scan * sharper))]!, filled: 1, scan };
}
