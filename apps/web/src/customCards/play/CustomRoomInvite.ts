import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";

export type CustomRoomMode = Extract<CustomPlayMode, "private_automatic" | "private_manual">;

export type CustomRoomInvite = {
  code: string;
  mode: CustomRoomMode;
  customBuild: CustomBuildReference;
};
