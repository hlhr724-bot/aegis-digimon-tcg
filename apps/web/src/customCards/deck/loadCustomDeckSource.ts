import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { CustomCardsApiError } from "@/customCards/api/CustomCardsApiError";
import type { CustomDeckSource } from "@/customCards/deck/CustomDeckSource";
import type { CustomDeckTarget } from "@/customCards/navigation/CustomCardsRoute";

type FindSavedDeckParams<Deck> = { decks: readonly Deck[]; deckId: string };

function findSavedDeck<Deck extends { deckId: string }>({ decks, deckId }: FindSavedDeckParams<Deck>): Deck {
  const deck = decks.find((candidate) => candidate.deckId === deckId);
  if (!deck) {
    throw new CustomCardsApiError({ status: 404, response: { error: CustomCardsError.DECK_NOT_FOUND.value } });
  }
  return deck;
}

async function getUsedBuild(setId: string): Promise<CustomBuildReference> {
  const { libraryBuild, latestBuild } = await customCardsApi.getSetPage({ setId });
  return { setId, build: libraryBuild ?? latestBuild.build };
}

export async function loadCustomDeckSource(target: CustomDeckTarget): Promise<CustomDeckSource> {
  if (target.kind === "showcaseDeck") {
    const { setId, deckId } = target;
    const draftSet = await customCardsApi.getMySet({ setId });
    return {
      setId,
      deckId: deckId ?? crypto.randomUUID(),
      draftSet,
      ...(deckId !== undefined && { savedContents: findSavedDeck({ decks: draftSet.showcaseDecks, deckId }) }),
    };
  }
  if (target.kind === "newDeck") {
    const { setId } = target;
    return { setId, deckId: crypto.randomUUID(), publishedBuild: await getUsedBuild(setId) };
  }
  const { deckId } = target;
  const { decks } = await customCardsApi.listMyDecks();
  const savedContents = findSavedDeck({ decks, deckId });
  const { setId } = savedContents;
  return { setId, deckId, savedContents, publishedBuild: await getUsedBuild(setId) };
}
