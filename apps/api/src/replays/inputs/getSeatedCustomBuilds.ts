import { formatCustomBuildReferences } from "@aegis/shared/customCards/formatCustomBuildReferences";
import { parseCustomBuildReferences } from "@aegis/shared/customCards/parseCustomBuildReferences";
import { findFinalSeating } from "#api/replays/inputs/findFinalSeating";
import type { ReplayInput } from "#api/replays/inputs/types";

export function getSeatedCustomBuilds(inputs: readonly ReplayInput[]): string | undefined {
  const builds = ([0, 1] as const).flatMap((seat) =>
    parseCustomBuildReferences(findFinalSeating({ inputs, seat })?.deckRules.customBuild),
  );
  return formatCustomBuildReferences(builds) || undefined;
}
