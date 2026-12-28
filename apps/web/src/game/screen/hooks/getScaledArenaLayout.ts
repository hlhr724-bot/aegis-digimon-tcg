import { getScaledCardWidth } from "@/game/screen/hooks/getScaledCardWidth";
import type { ArenaLayout } from "@/game/screen/hooks/useArenaLayout";

type Params = { layout: ArenaLayout; factor: number };

export function getScaledArenaLayout({ layout, factor }: Params): ArenaLayout {
  return {
    ...layout,
    arenaPermanentWidth: getScaledCardWidth({ width: layout.arenaPermanentWidth, factor }),
    arenaPileWidth: getScaledCardWidth({ width: layout.arenaPileWidth, factor }),
    arenaRaisingWidth: getScaledCardWidth({ width: layout.arenaRaisingWidth, factor }),
    arenaSidelineBasisWidth: getScaledCardWidth({ width: layout.arenaSidelineBasisWidth, factor }),
    handCardWidth: getScaledCardWidth({ width: layout.handCardWidth, factor }),
    handMinExposure:
      layout.handMinExposure === undefined ? undefined : Math.round(layout.handMinExposure * Math.max(1, factor)),
  };
}
