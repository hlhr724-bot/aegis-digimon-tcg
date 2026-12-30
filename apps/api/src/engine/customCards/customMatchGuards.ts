import type { GameState } from "@aegis/shared/schema/GameState";
import type { CustomMatchGuard } from "#api/engine/customCards/CustomMatchGuard";

export const customMatchGuards = new WeakMap<GameState, CustomMatchGuard>();
