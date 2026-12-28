import type { GameState } from "@aegis/shared/schema/GameState";
import type { Seat } from "@aegis/shared/schema/enums";

type ActingState = Pick<GameState, "gameOver" | "pendingDecision" | "combatWindow" | "turnSeat">;

export function actingSeatOf(state: ActingState): Seat {
  if (state.gameOver) return 0;
  return state.pendingDecision?.seat ?? state.combatWindow?.seat ?? state.turnSeat;
}
