import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import type { AppRoute } from "@/routes";
import { CollectionTab } from "@/screens/CollectionTab";

type SetParams = { setId: string };
type CardParams = SetParams & { cardNumber: number };
type ShowcaseDeckParams = SetParams & { deckId?: string };

export const customCardsRoutes = {
  browseSets: (): AppRoute => ({
    screen: "collection",
    collectionTab: CollectionTab.LAB.value,
    customCards: { kind: "browse" },
  }),
  mySets: (): AppRoute => ({
    screen: "collection",
    collectionTab: CollectionTab.LAB.value,
    customCards: { kind: "mine" },
  }),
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
  deck: ({ deckId }: { deckId: string }): AppRoute => ({
    screen: "customDeck",
    customCards: { kind: "deck", deckId },
  }),
  newDeck: ({ setId }: SetParams): AppRoute => ({ screen: "customDeck", customCards: { kind: "newDeck", setId } }),
  showcaseDeck: ({ setId, deckId }: ShowcaseDeckParams): AppRoute => ({
    screen: "customDeck",
    customCards: { kind: "showcaseDeck", setId, ...(deckId !== undefined && { deckId }) },
  }),
  play: (target: Omit<CustomPlayTarget, "kind"> = {}): AppRoute => ({
    screen: "customPlay",
    customCards: { kind: "play", ...target },
  }),
};
