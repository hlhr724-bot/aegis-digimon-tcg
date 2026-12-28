import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";

type Params = { setColors: readonly CardColor[] };

export function createCardFacts({ setColors }: Params): CustomCardFacts {
  return {
    name: "",
    kind: CardKind.Digimon,
    colors: [setColors[0] ?? CardColor.Red],
    level: customCardLimits.digimonLevelMin,
    playCost: 3,
    dp: 2_000,
    evoCosts: [],
    attributes: [],
    types: [],
  };
}
