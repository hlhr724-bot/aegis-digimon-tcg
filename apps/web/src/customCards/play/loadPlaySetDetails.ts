import type { CustomBuildSummary } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import type { PlaySetDetails } from "@/customCards/play/PlaySetDetails";

type Params = { setId: string; isOwn: boolean; prefersPreview: boolean };

function getOwnBuilds(builds: readonly CustomBuildSummary[]): CustomBuildSummary[] {
  return [...builds]
    .sort((first, second) => second.build - first.build)
    .filter(({ kind }, index) => index === 0 || kind === CustomBuildKind.PUBLISHED.value);
}

export async function loadPlaySetDetails({ setId, isOwn, prefersPreview }: Params): Promise<PlaySetDetails> {
  if (isOwn) {
    const { name, authorName, colors, builds, latestBuild } = await customCardsApi.getMySet({ setId });
    const playableBuilds = getOwnBuilds(builds);
    const newestBuild = playableBuilds[0]?.build;
    return {
      setId,
      name,
      authorName,
      colors,
      builds: playableBuilds,
      usedBuild: prefersPreview ? newestBuild : (latestBuild?.build ?? newestBuild),
    };
  }
  const { name, authorName, colors, builds, latestBuild, libraryBuild } = await customCardsApi.getSetPage({ setId });
  return { setId, name, authorName, colors, builds, usedBuild: libraryBuild ?? latestBuild.build };
}
