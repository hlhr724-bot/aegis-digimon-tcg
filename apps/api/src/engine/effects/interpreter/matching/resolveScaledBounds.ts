import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import type { EffectContext } from "#api/engine/effects/EffectContext";
import {
  materializeLevelComparisonScaling,
  materializePlayCostLteScaling,
} from "#api/engine/effects/interpreter/actions/play";
import { scaleFactor } from "#api/engine/effects/interpreter/scaling";

type Params = { ctx: EffectContext; filter: Filter };

export function resolveScaledBounds({ ctx, filter }: Params): Filter {
  const levelScaling = filter.levelComparison?.scaling;
  const levelBonus = levelScaling === undefined ? 0 : scaleFactor(ctx, levelScaling);
  const levelTarget = materializeLevelComparisonScaling({ filter, count: 1 }, levelBonus);
  const { filter: costFilter } = materializePlayCostLteScaling(ctx, levelTarget);
  const { dpAtMostScaling, ...resolved } = costFilter;
  if (dpAtMostScaling !== undefined) {
    resolved.dpAtMost = (resolved.dpAtMost ?? 0) + scaleFactor(ctx, dpAtMostScaling) * (dpAtMostScaling.bonus ?? 1);
  }
  const resolveAll = (filters: Filter[]) => filters.map((branch) => resolveScaledBounds({ ctx, filter: branch }));
  return {
    ...resolved,
    ...(resolved.or && { or: resolveAll(resolved.or) }),
    ...(resolved.and && { and: resolveAll(resolved.and) }),
    ...(resolved.not && { not: resolveScaledBounds({ ctx, filter: resolved.not }) }),
    ...(resolved.orFilters && { orFilters: resolveAll(resolved.orFilters) }),
  };
}
