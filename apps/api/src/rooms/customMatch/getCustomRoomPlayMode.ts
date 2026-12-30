import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { GameMode } from "@aegis/shared/manual/GameMode";

type Params = { botRoom?: boolean; private?: boolean; gameMode?: unknown };

export function getCustomRoomPlayMode({ botRoom, private: isPrivate, gameMode }: Params): CustomPlayMode {
  if (botRoom) {
    return CustomPlayMode.BOT.value;
  }
  if (!isPrivate) {
    return CustomPlayMode.QUEUE.value;
  }
  return gameMode === GameMode.MANUAL.value
    ? CustomPlayMode.PRIVATE_MANUAL.value
    : CustomPlayMode.PRIVATE_AUTOMATIC.value;
}
