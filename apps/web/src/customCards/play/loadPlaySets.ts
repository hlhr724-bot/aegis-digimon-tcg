import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import type { CustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";

type Params = { signedIn: boolean; target: CustomPlayTarget };
type PlaySet = { setId: string; build?: number; isOwn: boolean; isDraft?: boolean; showcaseBuild?: number };
export type PlayLibrary = { sets: PlaySet[]; decks: CustomDeck[] };

export async function loadPlaySets({ signedIn, target }: Params): Promise<PlayLibrary> {
  const [library, mine, listed, saved] = await Promise.all([
    signedIn ? customCardsApi.listLibrary() : { sets: [] },
    signedIn ? customCardsApi.listMySets() : { sets: [] },
    customCardsApi.listListedSets(),
    signedIn ? customCardsApi.listMyDecks() : { decks: [] },
  ]);
  const available = new Map<string, PlaySet>();
  const blocked = new Set<string>();
  for (const { set, addedBuild } of library.sets) {
    available.set(set.setId, { setId: set.setId, build: addedBuild.build, isOwn: false });
  }
  for (const { setId, latestBuild, moderation, cardCount, visibility } of mine.sets) {
    if (moderation.state !== CustomSetModerationState.OK.value || !cardCount) {
      blocked.add(setId);
      continue;
    }
    const isDraft = !latestBuild || visibility === CustomSetVisibility.DRAFT.value;
    available.set(setId, { setId, build: isDraft ? undefined : latestBuild.build, isOwn: true, isDraft });
  }
  for (const { setId, latestBuild } of listed.sets) {
    if (!available.has(setId)) {
      available.set(setId, { setId, build: latestBuild.build, isOwn: false });
    }
  }
  const sets = new Map<string, PlaySet>();
  if (target.setId) {
    const source = available.get(target.setId);
    const separateShowcase =
      target.isShowcase &&
      !target.hostsRoom &&
      target.build !== undefined &&
      target.build !== source?.build &&
      saved.decks.some(({ setId }) => setId === target.setId);
    sets.set(target.setId, {
      setId: target.setId,
      isOwn: source?.isOwn ?? false,
      isDraft: source?.isDraft,
      build: separateShowcase ? source?.build : (target.build ?? source?.build),
      showcaseBuild: separateShowcase ? target.build : undefined,
    });
  }
  if (!target.hostsRoom) {
    for (const { setId } of saved.decks) {
      if (!sets.has(setId) && !blocked.has(setId)) {
        sets.set(setId, available.get(setId) ?? { setId, isOwn: false });
      }
    }
    for (const [setId, source] of available) {
      if (!sets.has(setId) && !blocked.has(setId)) {
        sets.set(setId, source);
      }
    }
  }
  return { sets: Array.from(sets.values()), decks: saved.decks };
}
