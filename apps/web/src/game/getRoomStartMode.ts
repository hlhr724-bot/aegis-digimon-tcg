import {
  ROOM_TYPE,
  ROOM_TYPE_BETA,
  ROOM_TYPE_BOT,
  ROOM_TYPE_CUSTOM,
  ROOM_TYPE_CUSTOM_BOT,
  ROOM_TYPE_RANKED,
  ROOM_TYPE_UNLIMITED,
} from "@aegis/shared/protocol/messages";
import type { StartMode } from "@/screens/Lobby";

const START_MODE_BY_ROOM_TYPE: ReadonlyMap<string, StartMode> = new Map([
  [ROOM_TYPE, "casual"],
  [ROOM_TYPE_BETA, "beta"],
  [ROOM_TYPE_BOT, "bot"],
  [ROOM_TYPE_CUSTOM, "casual"],
  [ROOM_TYPE_CUSTOM_BOT, "bot"],
  [ROOM_TYPE_RANKED, "ranked"],
  [ROOM_TYPE_UNLIMITED, "unlimited"],
]);

type GetRoomStartModeParams = {
  roomName: string | undefined;
};

export function getRoomStartMode({ roomName }: GetRoomStartModeParams): StartMode | undefined {
  return roomName === undefined ? undefined : START_MODE_BY_ROOM_TYPE.get(roomName);
}
