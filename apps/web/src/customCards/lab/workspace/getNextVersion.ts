import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";

export function getNextVersion({ latestBuild }: Pick<OwnCustomSet, "latestBuild">): number {
  return (latestBuild?.version ?? 0) + 1;
}
