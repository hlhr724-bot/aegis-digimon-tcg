import type { Intent } from "@aegis/shared/protocol/intents";
import type { RoomPlayer } from "#api/rooms/customMatch/startCustomRooms.fixture";

type Params = { player: RoomPlayer; intent: Intent };

export function sendIntent({ player: { room, sessionId }, intent }: Params): void {
  const client = room.clients.find((entry) => entry.sessionId === sessionId);
  Reflect.get(room, "handleIntent").call(room, client, intent);
}
