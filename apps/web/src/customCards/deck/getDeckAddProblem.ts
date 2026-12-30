import { getCardDefinition } from "@aegis/shared/cards/registry";
import { sharedCardNumberCount } from "@aegis/shared/cards/sharedCardNumbers";
import type { ResolvedCustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { formatCopyLimit, formatPairViolations } from "@aegis/shared/deckFormat";
import { EGG_DECK_TARGET, MAIN_DECK_TARGET } from "@aegis/shared/decks/legality";
import { DeckAddProblem } from "@/customCards/deck/DeckAddProblem";
import { isEggCard } from "@/screens/deckCounts";

type Params = { cardId: string; deck: Pick<ResolvedCustomDeck, "mainDeck" | "eggDeck"> };

const FORMAT = "standard";

export function getDeckAddProblem({ cardId, deck }: Params): DeckAddProblem | undefined {
  const definition = getCardDefinition(cardId);
  const cardIds = [...deck.mainDeck, ...deck.eggDeck];
  if (!definition || sharedCardNumberCount(cardIds, cardId) >= formatCopyLimit(cardId, FORMAT)) {
    return DeckAddProblem.COPY_LIMIT.value;
  }
  if (formatPairViolations([...cardIds, cardId], FORMAT).length > formatPairViolations(cardIds, FORMAT).length) {
    return DeckAddProblem.FORBIDDEN_PAIR.value;
  }
  if (isEggCard(definition)) {
    return deck.eggDeck.length >= EGG_DECK_TARGET ? DeckAddProblem.EGG_DECK_FULL.value : undefined;
  }
  return deck.mainDeck.length >= MAIN_DECK_TARGET ? DeckAddProblem.MAIN_DECK_FULL.value : undefined;
}
