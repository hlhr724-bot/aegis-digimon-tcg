import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { parseCustomBuildReference } from "@aegis/shared/customCards/parseCustomBuildReference";
import { GameMode } from "@aegis/shared/manual/GameMode";
import type { CustomRoomInvite } from "@/customCards/play/CustomRoomInvite";
import { lookupPrivateRoom } from "@/net/client";

type Params = { code: string };

export async function loadCustomRoom({ code }: Params): Promise<CustomRoomInvite | undefined> {
  const { customBuild, gameMode } = await lookupPrivateRoom(code);
  const reference = parseCustomBuildReference(customBuild);
  return (
    reference && {
      code,
      customBuild: reference,
      mode:
        gameMode === GameMode.MANUAL.value
          ? CustomPlayMode.PRIVATE_MANUAL.value
          : CustomPlayMode.PRIVATE_AUTOMATIC.value,
    }
  );
}
