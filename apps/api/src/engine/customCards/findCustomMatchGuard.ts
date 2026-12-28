import type { CustomMatchGuard } from "#api/engine/customCards/CustomMatchGuard";
import { customMatchGuards } from "#api/engine/customCards/customMatchGuards";
import type { EffectContext } from "#api/engine/effects/EffectContext";

type Params = { game?: Pick<EffectContext["game"], "state"> };

export function findCustomMatchGuard({ game }: Params): CustomMatchGuard | undefined {
  return game?.state === undefined ? undefined : customMatchGuards.get(game.state);
}
