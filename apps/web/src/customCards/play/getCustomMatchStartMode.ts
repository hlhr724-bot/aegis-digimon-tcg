import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import type { CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import type { StartMode } from "@/screens/Lobby";

export function getCustomMatchStartMode({
  mode,
  room,
}: CustomMatchRequest): Extract<StartMode, "casual" | "bot" | "private_host" | "private_guest"> {
  if (mode === CustomPlayMode.QUEUE.value) {
    return "casual";
  }
  if (mode === CustomPlayMode.BOT.value) {
    return "bot";
  }
  return room && !room.host ? "private_guest" : "private_host";
}
