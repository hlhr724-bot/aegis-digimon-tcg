import { formatCustomDeckEntry } from "@aegis/shared/customCards/formatCustomDeckEntry";
import { RED_DECK } from "../../../api/dist/engine/testDecks.js";
import { seededCardCount } from "./seededCardCount";
import type { MemoryAccount, MemoryApi } from "./startMemoryApi";

type Params = {
  api: MemoryApi;
  account: MemoryAccount;
  set: { setId: string; name: string; setCode: string };
};

const COPIES = 4;

export async function seedCustomDeck({ api, account, set }: Params): Promise<{ deckName: string }> {
  const deckName = `${set.name} deck`;
  const customEntries = Array.from({ length: seededCardCount }, (_, index) =>
    Array.from({ length: COPIES }, () => formatCustomDeckEntry(index + 1)),
  ).flat();
  await api.request({
    account,
    method: "PUT",
    path: `/account/custom-decks/${crypto.randomUUID()}`,
    body: {
      setId: set.setId,
      name: deckName,
      mainDeck: [...customEntries, ...RED_DECK.mainDeck.slice(customEntries.length)],
      eggDeck: RED_DECK.eggDeck,
    },
  });
  return { deckName };
}
