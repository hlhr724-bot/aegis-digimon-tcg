import type { CustomBuildReference } from "#shared/customCards/CustomBuildReference";
import { formatCustomBuildReference } from "#shared/customCards/formatCustomBuildReference";

export function formatCustomBuildReferences(builds: readonly CustomBuildReference[]): string {
  return [...new Set(builds.map(formatCustomBuildReference))].join(",");
}
