import type { BotDifficulty } from "@aegis/shared/bot/BotDifficulty";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import type { CustomQueueScope } from "@/customCards/play/CustomQueueScope";

export type CustomMatchDeck = { name: string; mainDeck: string[]; eggDeck: string[] };

export type CustomMatchRequest = {
  customBuild: CustomBuildReference;
  mode: CustomPlayMode;
  deck: CustomMatchDeck;
  queueScope?: CustomQueueScope;
  botDeck?: CustomMatchDeck;
  botDifficulty?: BotDifficulty;
  room?: { code: string; host: boolean; waitForHost?: boolean };
};
