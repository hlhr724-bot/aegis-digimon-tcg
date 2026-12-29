import type { GameEngine } from "#api/engine/GameEngine";
import type { AegisRoom } from "#api/rooms/AegisRoom";

export function getRoomEngine(room: AegisRoom): GameEngine {
  return Reflect.get(room, "engine") as GameEngine;
}
