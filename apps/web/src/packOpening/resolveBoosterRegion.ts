import { BoosterRegion } from "@aegis/shared/packOpening/BoosterRegion";
import { getBoosterBoxModel } from "@aegis/shared/packOpening/getBoosterBoxModel";

type Params = {
  setId: string;
  region?: BoosterRegion;
};

export function resolveBoosterRegion({ setId, region = BoosterRegion.WORLD.value }: Params): BoosterRegion {
  return getBoosterBoxModel({ setId, region }) ? region : BoosterRegion.WORLD.value;
}
