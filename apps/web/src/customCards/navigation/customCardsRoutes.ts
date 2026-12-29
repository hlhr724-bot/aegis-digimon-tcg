import type { CustomPlayTarget, DeckRoom } from "@/customCards/navigation/CustomCardsRoute";
import type { AppRoute } from "@/routes";

type DeckParams = { deckId: string; build?: number; room?: DeckRoom };
type NewDeckParams = { setId: string; build?: number; room?: DeckRoom };
type SetParams = { setId: string };
type CardParams = SetParams & { cardNumber: number };
type ShowcaseDeckParams = SetParams & { deckId?: string };

export const customCardsRoutes = {
  browseSets: (): AppRoute => ({ screen: "customLab", customCards: { kind: "browse" } }),
  cardLab: (): AppRoute => ({ screen: "customLab", customCards: { kind: "lab" } }),
  setPage: ({ setId }: SetParams): AppRoute => ({ screen: "customLab", customCards: { kind: "set", setId } }),
  setWorkspace: ({ setId }: SetParams): AppRoute => ({
    screen: "customLab",
    customCards: { kind: "workspace", setId },
  }),
  editCard: ({ setId, cardNumber }: CardParams): AppRoute => ({
    screen: "customLab",
    customCards: { kind: "card", setId, cardNumber },
  }),
  newCard: ({ setId }: SetParams): AppRoute => ({ screen: "customLab", customCards: { kind: "card", setId } }),
  deck: ({ deckId, build, room }: DeckParams): AppRoute => ({
    screen: "customDeck",
    customCards: { kind: "deck", deckId, build, room },
  }),
  newDeck: ({ setId, build, room }: NewDeckParams): AppRoute => ({
    screen: "customDeck",
    customCards: { kind: "newDeck", setId, build, room },
  }),
  showcaseDeck: ({ setId, deckId }: ShowcaseDeckParams): AppRoute => ({
    screen: "customDeck",
    customCards: { kind: "showcaseDeck", setId, ...(deckId !== undefined && { deckId }) },
  }),
  play: (target: Omit<CustomPlayTarget, "kind"> = {}): AppRoute => ({
    screen: "customPlay",
    customCards: { kind: "play", ...target },
  }),
};
