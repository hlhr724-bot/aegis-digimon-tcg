import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import type { CustomRoomInvite } from "@/customCards/play/CustomRoomInvite";

export function getReturningRoom({
  roomCode,
  hostsRoom,
  setId,
  build,
  mode,
}: CustomPlayTarget): CustomRoomInvite | undefined {
  if (!roomCode || hostsRoom !== false || setId === undefined || build === undefined) {
    return undefined;
  }
  return {
    code: roomCode,
    customBuild: { setId, build },
    mode:
      mode === CustomPlayMode.PRIVATE_MANUAL.value
        ? CustomPlayMode.PRIVATE_MANUAL.value
        : CustomPlayMode.PRIVATE_AUTOMATIC.value,
  };
}
