import type { OwnCustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";

export function hasDraftChanges({
  latestBuild,
  updatedAt,
}: Pick<OwnCustomSetSummary, "latestBuild" | "updatedAt">): boolean {
  return latestBuild === null || updatedAt > latestBuild.createdAt;
}
