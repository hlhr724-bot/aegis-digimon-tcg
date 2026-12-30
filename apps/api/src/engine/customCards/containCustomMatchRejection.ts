import type { GameState } from "@aegis/shared/schema/GameState";
import { containCustomMatchError } from "#api/engine/customCards/containCustomMatchError";
import { customMatchGuards } from "#api/engine/customCards/customMatchGuards";

type Params = { state: GameState; settled: Promise<unknown> | undefined };

export function containCustomMatchRejection({ state, settled }: Params): void {
  if (customMatchGuards.has(state)) {
    settled?.catch((error: unknown) => containCustomMatchError({ state, error }));
  }
}
