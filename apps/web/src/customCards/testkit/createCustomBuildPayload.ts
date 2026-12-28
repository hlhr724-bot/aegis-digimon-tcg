import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { buildCustomCardDefinition } from "@aegis/shared/customCards/buildCustomCardDefinition";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";

type TestCard = { cardNumber: number; isScripted?: boolean; faceImageHash?: string; facts?: Partial<CustomCardFacts> };

type Params = Partial<Omit<CustomBuildPayload, "cards">> & { cards?: readonly TestCard[] };

export function createCustomBuildPayload({
  setId = "K7M4Q2XP",
  build = 3,
  setCode = "TBR",
  cards = [{ cardNumber: 6 }],
  ...overrides
}: Params = {}): CustomBuildPayload {
  return {
    kind: CustomBuildKind.PUBLISHED.value,
    version: 3,
    name: "Tidebreak Rebellion",
    authorName: "Marlowe",
    showcaseDecks: [],
    byteSize: 1_024,
    ...overrides,
    setId,
    build,
    setCode,
    cards: cards.map(({ cardNumber, isScripted = true, faceImageHash = "a".repeat(64), facts }) => ({
      definition: buildCustomCardDefinition({
        facts: {
          name: `Tide Card ${cardNumber}`,
          kind: CardKind.Digimon,
          colors: [CardColor.Blue],
          level: 4,
          playCost: 5,
          dp: 5_000,
          evoCosts: [],
          attributes: [],
          types: [],
          ...facts,
        },
        identity: { setId, build, cardNumber, setCode, isScripted, faceImageHash },
      }),
      compiled: null,
    })),
  };
}
