import type { Permanent } from "@aegis/shared/schema/Permanent";
import type { FieldMove } from "@/game/fieldOrder/FieldMove";
import { fieldOrderStore } from "@/game/fieldOrder/fieldOrderStore";
import { orderFieldDigimon } from "@/game/fieldOrder/orderFieldDigimon";
import { getSupportKindRank } from "@/game/screen/model/getSupportKindRank";

type GetFieldMoveParams = {
  matchId: string;
  permanents: readonly Permanent[];
  chosenIds: readonly string[];
  permanentId: string;
};

export function getFieldMove({
  matchId,
  permanents,
  chosenIds,
  permanentId,
}: GetFieldMoveParams): FieldMove | undefined {
  const digimonIds = orderFieldDigimon({ permanents, chosenIds })
    .filter((permanent) => getSupportKindRank(permanent) === undefined)
    .map((permanent) => permanent.permanentId);
  const index = digimonIds.indexOf(permanentId);
  if (index < 0 || digimonIds.length < 2) {
    return undefined;
  }
  const buildMove = (target: number) => {
    const neighbour = digimonIds[target];
    if (neighbour === undefined) {
      return undefined;
    }
    return () => {
      const ids = [...digimonIds];
      ids[target] = permanentId;
      ids[index] = neighbour;
      fieldOrderStore.setIds({ matchId, ids });
    };
  };
  return { onMoveLeft: buildMove(index - 1), onMoveRight: buildMove(index + 1) };
}
