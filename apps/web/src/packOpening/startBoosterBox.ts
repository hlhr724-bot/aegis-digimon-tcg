import type { BoosterRegion } from "@aegis/shared/packOpening/BoosterRegion";
import type { BoosterProgress } from "@/packOpening/BoosterProgress";
import { resolveBoosterRegion } from "@/packOpening/resolveBoosterRegion";

type Params = {
  setId: string;
  region?: BoosterRegion;
};

export function startBoosterBox({ setId, region }: Params): BoosterProgress {
  return { version: 2, activeBox: { setId, region: resolveBoosterRegion({ setId, region }), packs: [] } };
}
