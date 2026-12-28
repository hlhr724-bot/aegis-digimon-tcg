import type { Permanent } from "@aegis/shared/schema/Permanent";
import type { FieldMove } from "@/game/fieldOrder/FieldMove";
import { getFieldDigimonIds } from "@/game/fieldOrder/getFieldDigimonIds";
import { saveFieldOrder } from "@/game/fieldOrder/saveFieldOrder";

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
  const digimonIds = getFieldDigimonIds({ permanents, chosenIds });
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
      saveFieldOrder({ matchId, ids });
    };
  };
  return { onMoveLeft: buildMove(index - 1), onMoveRight: buildMove(index + 1) };
}
