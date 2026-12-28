import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import type { RoomCreateOptions } from "#api/rooms/AegisRoom";

type Params = { options: RoomCreateOptions; playMode: CustomPlayMode };

export function getCustomRoomSettings({ options, playMode }: Params): RoomCreateOptions {
  const roomSettings: RoomCreateOptions = {
    private: options.private,
    botRoom: options.botRoom,
    betaBattleRoom: options.betaBattleRoom,
    seriesId: options.seriesId,
    seriesNonce: options.seriesNonce,
    seed: options.seed,
    format: "standard",
    bestOf: 1,
  };
  if (playMode === CustomPlayMode.QUEUE.value) {
    return { ...roomSettings, matchTimer: true };
  }
  return {
    ...roomSettings,
    manualRoom: playMode === CustomPlayMode.PRIVATE_MANUAL.value,
    roomCode: options.roomCode,
    matchTimer: options.matchTimer,
    timerStartSeconds: options.timerStartSeconds,
    timerRefillSeconds: options.timerRefillSeconds,
    allowRollback: options.allowRollback,
    requireApproval: options.requireApproval,
    spectatorsSeeHands: options.spectatorsSeeHands,
    turnOrder: options.turnOrder,
    botHandicap: options.botHandicap,
  };
}
