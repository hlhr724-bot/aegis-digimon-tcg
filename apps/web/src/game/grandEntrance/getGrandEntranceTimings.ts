import { EFFECT_SPEED_SCALE, getEffectSpeed, showcaseExtraHoldMs } from "@/game/pacing";
import { TIMINGS } from "@/game/timings";

export function getGrandEntranceTimings({ mine }: { mine: boolean }) {
  const scale = Math.min(1, EFFECT_SPEED_SCALE[getEffectSpeed()]);
  const rise = Math.round(TIMINGS.grandEntranceRise * scale);
  const reveal = Math.round(TIMINGS.grandEntranceReveal * scale);
  const land = Math.round(TIMINGS.grandEntranceLand * scale);
  const landAt = rise + reveal + Math.round(TIMINGS.grandEntranceHold * scale) + showcaseExtraHoldMs({ mine });
  return { rise, reveal, land, landAt, total: landAt + land };
}
