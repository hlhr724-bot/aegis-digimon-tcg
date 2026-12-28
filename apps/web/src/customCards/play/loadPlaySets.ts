import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import type { PlaySets } from "@/customCards/play/PlaySet";

type Params = { signedIn: boolean };

export async function loadPlaySets({ signedIn }: Params): Promise<PlaySets> {
  const [library, mine, listed] = await Promise.all([
    signedIn ? customCardsApi.listLibrary() : { sets: [] },
    signedIn ? customCardsApi.listMySets() : { sets: [] },
    customCardsApi.listListedSets(),
  ]);
  const own = mine.sets
    .filter(({ moderation, cardCount }) => moderation.state === CustomSetModerationState.OK.value && cardCount > 0)
    .map(({ setId, name }) => ({ setId, name, isOwn: true }));
  const knownSetIds = new Set(mine.sets.map(({ setId }) => setId));
  const added = library.sets
    .filter(({ set }) => !knownSetIds.has(set.setId))
    .map(({ set: { setId, name } }) => ({ setId, name, isOwn: false }));
  for (const { setId } of added) {
    knownSetIds.add(setId);
  }
  return {
    library: added,
    own,
    listed: listed.sets
      .filter(({ setId }) => !knownSetIds.has(setId))
      .map(({ setId, name }) => ({ setId, name, isOwn: false })),
  };
}
