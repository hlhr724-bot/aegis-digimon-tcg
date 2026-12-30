import type { GameState } from "@aegis/shared/schema/GameState";
import type { CustomMatchFailure } from "#api/engine/customCards/CustomMatchFailure";

type Params = { state: GameState; failure: CustomMatchFailure };

export function showCustomMatchFailure({ state, failure }: Params): void {
  state.customFailureReason = failure.reason;
  state.customFailureCardId = failure.cardId ?? "";
}
