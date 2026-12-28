import type { GameState } from "@aegis/shared/schema/GameState";
import { customMatchGuards } from "#api/engine/customCards/customMatchGuards";

type Params = { state: GameState; error: unknown };

export function containCustomMatchError({ state, error }: Params): boolean {
  const guard = customMatchGuards.get(state);
  guard?.fail(error);
  return guard !== undefined;
}
