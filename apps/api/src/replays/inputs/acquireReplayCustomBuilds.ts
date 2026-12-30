import { formatCustomBuildReference } from "@aegis/shared/customCards/formatCustomBuildReference";
import { parseCustomBuildReferences } from "@aegis/shared/customCards/parseCustomBuildReferences";
import { acquireCustomBuild } from "#api/engine/customCards/acquireCustomBuild";
import { loadedCustomBuilds } from "#api/engine/customCards/loadedCustomBuilds";
import type { ReplayRecord } from "#api/replays/inputs/types";

type Params = Pick<ReplayRecord, "rules" | "customBuilds">;

export function acquireReplayCustomBuilds({ rules, customBuilds = [] }: Params): () => void {
  const releases: (() => void)[] = [];
  const releaseAll = () => releases.forEach((release) => release());
  try {
    for (const key of parseCustomBuildReferences(rules.customBuild).map(formatCustomBuildReference)) {
      const payload = customBuilds.find((carried) => formatCustomBuildReference(carried) === key);
      if (payload !== undefined) {
        const acquisition = acquireCustomBuild(payload);
        if (!acquisition.isLoaded) {
          throw new Error(`The replay carries custom build ${key}, but it cannot be loaded: ${acquisition.reason}.`);
        }
        releases.push(acquisition.release);
      } else if (!loadedCustomBuilds.has(key)) {
        throw new Error(
          `This match used custom build ${key}, which the replay does not carry. Set DATABASE_URL (or PGHOST/PGDATABASE) ` +
            "and write the file again with `pnpm replay fetch <reportId>` or `pnpm replay extract <matchId>`.",
        );
      }
    }
  } catch (error) {
    releaseAll();
    throw error;
  }
  return releaseAll;
}
