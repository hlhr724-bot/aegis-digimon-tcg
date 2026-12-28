import type { ArenaLayout } from "@/game/screen/hooks/useArenaLayout";

const COMPACT_SCALE = 0.5;
const COMPACT_MIN_WIDTH = 40;
const COMPACT_MIN_EXPOSURE = 26;
const PICKING_SCALE = 1.21;
const ENLARGED_MIN_WIDTH = 84;
const BROWSING_SCALE = 1.32;
const BROWSING_MAX_WIDTH = 94;
const PICKING_EXPOSED_FRACTION = 0.53;
const BROWSING_EXPOSED_FRACTION = 0.45;

type Params = {
  layout: Pick<ArenaLayout, "portraitArena" | "handCardWidth" | "handMinExposure">;
  picking: boolean;
  available: boolean;
  enlarged: boolean;
};

export type HandSize = {
  dockCardWidth: number;
  cardWidth: number;
  minExposure: number | undefined;
  compact: boolean;
  enlarged: boolean;
};

export function handSizeOf({ layout, picking, available, enlarged }: Params): HandSize {
  const { handCardWidth, handMinExposure } = layout;
  if (!available || !layout.portraitArena)
    return {
      dockCardWidth: handCardWidth,
      cardWidth: handCardWidth,
      minExposure: handMinExposure,
      compact: false,
      enlarged: false,
    };
  const dockCardWidth = Math.max(COMPACT_MIN_WIDTH, Math.round(handCardWidth * COMPACT_SCALE));
  if (!enlarged && !picking)
    return {
      dockCardWidth,
      cardWidth: dockCardWidth,
      minExposure: COMPACT_MIN_EXPOSURE,
      compact: true,
      enlarged: false,
    };
  const cardWidth = Math.max(
    ENLARGED_MIN_WIDTH,
    picking
      ? Math.round(handCardWidth * PICKING_SCALE)
      : Math.min(BROWSING_MAX_WIDTH, Math.round(handCardWidth * BROWSING_SCALE)),
  );
  return {
    dockCardWidth,
    cardWidth,
    minExposure: Math.round(cardWidth * (picking ? PICKING_EXPOSED_FRACTION : BROWSING_EXPOSED_FRACTION)),
    compact: false,
    enlarged: true,
  };
}
