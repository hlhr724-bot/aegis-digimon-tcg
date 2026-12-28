import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";

export type CustomMatchDeck = { name: string; mainDeck: string[]; eggDeck: string[] };

export type CustomMatchRequest = {
  customBuild: CustomBuildReference;
  mode: CustomPlayMode;
  deck: CustomMatchDeck;
  botDeck?: CustomMatchDeck;
  room?: { code: string; host: boolean };
};
