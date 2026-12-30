import type { CustomSetCard, OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";

type Params = { card: Pick<CustomSetCard, "updatedAt">; set: Pick<OwnCustomSet, "latestBuild"> };

export function isCardChanged({ card, set: { latestBuild } }: Params): boolean {
  return latestBuild !== null && card.updatedAt > latestBuild.createdAt;
}
