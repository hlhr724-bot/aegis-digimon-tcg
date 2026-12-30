import { useMemo, useState } from "react";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import type {
  CustomDeckContents,
  CustomDeckEntry,
  ResolvedCustomDeck,
} from "@aegis/shared/customCards/CustomDeckContracts";
import { resolveCustomDeck } from "@aegis/shared/customCards/resolveCustomDeck";
import type { CustomDeckSet } from "@/customCards/deck/CustomDeckSet";
import type { DeckAddProblem } from "@/customCards/deck/DeckAddProblem";
import { getDeckAddProblem } from "@/customCards/deck/getDeckAddProblem";
import { getDeckEntry } from "@/customCards/deck/getDeckEntry";
import { expand, isEggCard, toCountMap } from "@/screens/deckCounts";

type Params = { initialContents: CustomDeckContents; set: CustomDeckSet; unnamedDeck: string };

type RemoveParams = { entry: CustomDeckEntry; copies?: number };

type UsedCustomDeckContents = {
  name: string;
  setName: (name: string) => void;
  contents: CustomDeckContents;
  deck: ResolvedCustomDeck;
  counts: Readonly<Record<string, number>>;
  addCard: (cardId: string) => DeckAddProblem | undefined;
  removeEntry: (params: RemoveParams) => void;
};

export function useCustomDeckContents({ initialContents, set, unnamedDeck }: Params): UsedCustomDeckContents {
  const [name, setName] = useState(initialContents.name);
  const [cards, setCards] = useState(() => ({
    mainDeck: toCountMap(initialContents.mainDeck),
    eggDeck: toCountMap(initialContents.eggDeck),
  }));
  const contents = useMemo(
    () => ({
      name: name.trim() || unnamedDeck,
      mainDeck: expand(cards.mainDeck),
      eggDeck: expand(cards.eggDeck),
    }),
    [name, cards, unnamedDeck],
  );
  const deck = useMemo(
    () => resolveCustomDeck({ deck: contents, customBuild: set.customBuild, cardNumbers: set.cardNumbers }),
    [contents, set],
  );
  const counts = useMemo(() => toCountMap([...deck.mainDeck, ...deck.eggDeck]), [deck]);

  function addCard(cardId: string): DeckAddProblem | undefined {
    const problem = getDeckAddProblem({ cardId, deck });
    const definition = getCardDefinition(cardId);
    if (problem || !definition) {
      return problem;
    }
    const zone = isEggCard(definition) ? "eggDeck" : "mainDeck";
    const entry = getDeckEntry(cardId);
    setCards({ ...cards, [zone]: { ...cards[zone], [entry]: (cards[zone][entry] ?? 0) + 1 } });
    return undefined;
  }

  function removeEntry({ entry, copies = 1 }: RemoveParams): void {
    const zone = cards.mainDeck[entry] ? "mainDeck" : "eggDeck";
    const remaining = Math.max(0, (cards[zone][entry] ?? 0) - copies);
    setCards({ ...cards, [zone]: { ...cards[zone], [entry]: remaining } });
  }

  return { name, setName, contents, deck, counts, addCard, removeEntry };
}
