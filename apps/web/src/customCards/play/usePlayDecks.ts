import { useCallback, useMemo } from "react";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { useRequest } from "@/customCards/lab/shared/useRequest";
import { buildPlayDecks } from "@/customCards/play/buildPlayDecks";
import type { PlayDeck } from "@/customCards/play/PlayDeck";

type Params = { payload: CustomBuildPayload; signedIn: boolean };
type UsedPlayDecks = { decks: PlayDeck[]; isLoading: boolean; error: unknown; reload: () => Promise<void> };

export function usePlayDecks({ payload, signedIn }: Params): UsedPlayDecks {
  const loadSavedDecks = useCallback(
    async () => (signedIn ? (await customCardsApi.listMyDecks()).decks : []),
    [signedIn],
  );
  const { value: savedDecks, error, isLoading, reload } = useRequest(loadSavedDecks);
  const decks = useMemo(() => buildPlayDecks({ payload, savedDecks: savedDecks ?? [] }), [payload, savedDecks]);
  return { decks, error, isLoading: isLoading && savedDecks === undefined, reload };
}
