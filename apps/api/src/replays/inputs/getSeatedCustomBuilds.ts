import { formatCustomBuildReferences } from "@aegis/shared/customCards/formatCustomBuildReferences";
import { parseCustomBuildReferences } from "@aegis/shared/customCards/parseCustomBuildReferences";
import type { ReplayInput } from "#api/replays/inputs/types";

export function getSeatedCustomBuilds(inputs: readonly ReplayInput[]): string | undefined {
  const builds = [0, 1].flatMap((seat) => {
    const seating = inputs.findLast((input) => input.kind === "seat" && input.seat === seat);
    return seating?.kind === "seat" ? parseCustomBuildReferences(seating.deckRules.customBuild) : [];
  });
  return formatCustomBuildReferences(builds) || undefined;
}
