import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { resolveCustomDeck } from "@aegis/shared/customCards/resolveCustomDeck";
import type { PlayDeck } from "@/customCards/play/PlayDeck";

type Params = { payload: CustomBuildPayload; savedDecks: readonly CustomDeck[] };

export function buildPlayDecks({ payload, savedDecks }: Params): PlayDeck[] {
  const { setId, build, cards, showcaseDecks } = payload;
  const cardNumbers = new Set(cards.map(({ definition }) => definition.custom.cardNumber));
  return [
    ...savedDecks
      .filter((deck) => deck.setId === setId)
      .map((deck) => ({
        deckId: deck.deckId,
        name: deck.name,
        isShowcase: false,
        deck: resolveCustomDeck({ deck, customBuild: { setId, build }, cardNumbers }),
      })),
    ...showcaseDecks.map(({ deckId, name, mainDeck, eggDeck }) => ({
      deckId,
      name,
      isShowcase: true,
      deck: { mainDeck, eggDeck, missingCardNumbers: [] },
    })),
  ];
}
