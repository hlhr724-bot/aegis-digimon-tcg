import type { PlayerState } from "@aegis/shared/schema/PlayerState";
import { orderFieldDigimon } from "@/game/fieldOrder/orderFieldDigimon";

type Params = {
  viewer: PlayerState;
  opponent: PlayerState;
  fieldOrder?: readonly string[];
};

export function getFieldCopyLabels({ viewer, opponent, fieldOrder = [] }: Params): Map<string, string> {
  const permanents = [
    ...orderFieldDigimon({ permanents: viewer.battleArea, chosenIds: fieldOrder }),
    viewer.breeding,
    ...opponent.battleArea,
    opponent.breeding,
  ];
  const idsByCard = new Map<string, string[]>();
  for (const permanent of permanents) {
    const cardId = permanent?.topCard?.cardId;
    if (permanent && cardId) {
      idsByCard.set(cardId, [...(idsByCard.get(cardId) ?? []), permanent.permanentId]);
    }
  }
  return new Map(
    [...idsByCard.values()]
      .filter((permanentIds) => permanentIds.length > 1)
      .flatMap((permanentIds) =>
        permanentIds.map((permanentId, index): [string, string] => [permanentId, `#${index + 1}`]),
      ),
  );
}
