import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { getDeckPlayModes } from "@/customCards/play/getDeckPlayModes";
import type { PlayDeck } from "@/customCards/play/PlayDeck";

type Params = {
  decks: readonly PlayDeck[];
  deckId: string | undefined;
  payload: CustomBuildPayload;
  mode: CustomPlayMode;
};

export function findPlayableDeck({ decks, deckId, payload, mode }: Params): PlayDeck | undefined {
  return (
    decks.find((candidate) => candidate.deckId === deckId) ??
    decks.find(({ deck }) => getDeckPlayModes({ deck, payload }).includes(mode)) ??
    decks.find(({ deck }) => getDeckPlayModes({ deck, payload }).length > 0) ??
    decks[0]
  );
}
