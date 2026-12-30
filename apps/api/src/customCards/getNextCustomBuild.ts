import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";

export function getNextCustomBuild({ builds }: { builds: readonly CustomBuildReference[] }): number {
  return Math.max(0, ...builds.map(({ build }) => build)) + 1;
}
