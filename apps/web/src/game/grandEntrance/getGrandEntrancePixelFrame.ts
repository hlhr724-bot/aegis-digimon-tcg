type GrandEntrancePixelFrameParams = { elapsed: number; build: number; resolve: number };

export type GrandEntrancePixelFrame = { line: number; rendered: number };

export function getGrandEntrancePixelFrame({
  elapsed,
  build,
  resolve,
}: GrandEntrancePixelFrameParams): GrandEntrancePixelFrame {
  if (elapsed < build) {
    return { line: 1 - Math.max(0, elapsed) / build, rendered: 0 };
  }
  const rendered = resolve > 0 ? Math.min(1, (elapsed - build) / resolve) : 1;
  return { line: rendered, rendered };
}
