import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { formatCustomBuildReference } from "@aegis/shared/customCards/formatCustomBuildReference";
import { parseCustomBuildReferences } from "@aegis/shared/customCards/parseCustomBuildReferences";
import type { ReplayRecord } from "#api/replays/inputs/types";

type Params = Pick<ReplayRecord, "rules" | "customBuilds">;

export function listMissingCustomBuilds({ rules, customBuilds = [] }: Params): CustomBuildReference[] {
  const carried = new Set(customBuilds.map(formatCustomBuildReference));
  return parseCustomBuildReferences(rules.customBuild).filter(
    (reference) => !carried.has(formatCustomBuildReference(reference)),
  );
}
