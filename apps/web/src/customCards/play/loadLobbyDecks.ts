import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import { buildPlayDecks } from "@/customCards/play/buildPlayDecks";
import type { PlayLibrary } from "@/customCards/play/loadPlaySets";
import type { PlayDeck } from "@/customCards/play/PlayDeck";

export type LobbyDeck = PlayDeck & { key: string; payload: CustomBuildPayload };
type Params = { library: PlayLibrary; target: CustomPlayTarget; limit: number };
type Source = PlayLibrary["sets"][number];

async function getBuild(source: Source, target: CustomPlayTarget): Promise<number | undefined> {
  const { setId, build, isOwn } = source;
  const preview =
    isOwn && target.setId === setId && target.mode === CustomPlayMode.BOT.value && target.build === undefined;
  if (build !== undefined && !preview) return build;
  if (isOwn) {
    const { builds } = await customCardsApi.getMySet({ setId });
    return builds.reduce<number | undefined>(
      (latest, entry) => (latest === undefined || entry.build > latest ? entry.build : latest),
      build,
    );
  }
  const { libraryBuild, latestBuild } = await customCardsApi.getSetPage({ setId });
  return libraryBuild ?? latestBuild.build;
}

export async function loadLobbyDecks({ library, target, limit }: Params) {
  const results = await Promise.allSettled(
    library.sets.slice(0, limit).map(async (source): Promise<LobbyDeck[]> => {
      const build = await getBuild(source, target);
      if (build === undefined) return [];
      const reference = { setId: source.setId, build };
      await customBuildStore.load(reference);
      const payload = customBuildStore.get(reference)?.payload;
      if (!payload) throw new Error("Custom build unavailable");
      const playablePayload = source.isDraft ? { ...payload, kind: CustomBuildKind.PREVIEW.value } : payload;
      return buildPlayDecks({ payload: playablePayload, savedDecks: library.decks }).map((deck) => ({
        ...deck,
        key: JSON.stringify([source.setId, build, deck.isShowcase, deck.deckId]),
        payload: playablePayload,
      }));
    }),
  );
  const decks = results.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
  return {
    decks: decks.sort((first, second) => Number(first.isShowcase) - Number(second.isShowcase)),
    failed: results.some((result) => result.status === "rejected"),
  };
}
