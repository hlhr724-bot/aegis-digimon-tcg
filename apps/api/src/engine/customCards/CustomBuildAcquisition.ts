import type { CustomScriptProblem } from "@aegis/shared/customCards/script/CustomScriptProblem";
import type { CustomBuildRefusalReason } from "#api/engine/customCards/CustomBuildRefusalReason";

export interface CustomBuildRefusal {
  isLoaded: false;
  reason: CustomBuildRefusalReason;
  cardId?: string;
  problems?: CustomScriptProblem[];
}

export interface LoadedCustomBuild {
  isLoaded: true;
  release: () => void;
}

export type CustomBuildAcquisition = LoadedCustomBuild | CustomBuildRefusal;
