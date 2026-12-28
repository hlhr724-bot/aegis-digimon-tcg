import type { Permanent } from "@aegis/shared/schema/Permanent";
import { getSupportKindRank } from "@/game/screen/model/getSupportKindRank";

type OrderFieldDigimonParams = {
  permanents: readonly Permanent[];
  chosenIds: readonly string[];
};

export function orderFieldDigimon({ permanents, chosenIds }: OrderFieldDigimonParams): readonly Permanent[] {
  if (chosenIds.length === 0) {
    return permanents;
  }
  const isDigimon = (permanent: Permanent) => getSupportKindRank(permanent) === undefined;
  const rankOf = (permanent: Permanent) => {
    const rank = chosenIds.indexOf(permanent.permanentId);
    return rank < 0 ? chosenIds.length : rank;
  };
  const digimon = permanents.filter(isDigimon).sort((left, right) => rankOf(left) - rankOf(right));
  let next = 0;
  return permanents.map((permanent) => (isDigimon(permanent) ? digimon[next++]! : permanent));
}
