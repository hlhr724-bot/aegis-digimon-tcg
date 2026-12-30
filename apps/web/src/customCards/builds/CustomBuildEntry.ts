import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomBuildStatus } from "@/customCards/builds/CustomBuildStatus";

export type CustomBuildEntry = {
  status: CustomBuildStatus;
  payload?: CustomBuildPayload;
};
