import type { Permanent } from "@aegis/shared/schema/Permanent";
import { orderFieldDigimon } from "@/game/fieldOrder/orderFieldDigimon";
import { getSupportKindRank } from "@/game/screen/model/getSupportKindRank";

type GetFieldDigimonIdsParams = {
  permanents: readonly Permanent[];
  chosenIds: readonly string[];
};

export function getFieldDigimonIds(params: GetFieldDigimonIdsParams): string[] {
  return orderFieldDigimon(params)
    .filter((permanent) => getSupportKindRank(permanent) === undefined)
    .map((permanent) => permanent.permanentId);
}
