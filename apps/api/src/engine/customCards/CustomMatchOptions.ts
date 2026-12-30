import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { CustomMatchFailure } from "#api/engine/customCards/CustomMatchFailure";

export interface CustomMatchOptions {
  builds: readonly CustomBuildReference[];
  onFailure?: (failure: CustomMatchFailure) => void;
  onYield?: () => void;
}
