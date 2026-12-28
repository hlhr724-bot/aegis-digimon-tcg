import type { CustomBuildReference } from "#shared/customCards/CustomBuildReference";
import { parseCustomBuildReference } from "#shared/customCards/parseCustomBuildReference";

export function parseCustomBuildReferences(value: unknown): CustomBuildReference[] {
  if (typeof value !== "string" || value === "") {
    return [];
  }
  return value.split(",").flatMap((reference) => parseCustomBuildReference(reference) ?? []);
}
