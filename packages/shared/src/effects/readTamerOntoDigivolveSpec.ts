import type { CardEffect } from "#shared/effects/ir/card";
import type { Filter } from "#shared/effects/ir/filters/filter";
import type { DigivolutionRequirement } from "#shared/effects/ir/requirements/digivolve";
import type { CardColor } from "#shared/schema/enums";

export interface TamerOntoDigivolveSpec {
  asLevel: number;
  baseColors?: DigivolutionRequirement["baseColors"];
  baseNames?: string[];
  asColors?: CardColor[];
  costOverride?: number;
  placementCost?: DigivolutionRequirement["placementCost"];
}

export function readTamerOntoDigivolveSpec(effects: readonly CardEffect[]): TamerOntoDigivolveSpec | undefined {
  for (const { trigger, actions = [] } of effects) {
    for (const action of trigger === "Static" ? actions : []) {
      if (action.kind === "TamerOntoDigivolve") {
        const spec = createSpec({ asLevel: action.asLevel, filters: [getOntoFilter(action.onto)] });
        if (spec !== undefined) {
          return spec;
        }
      }
      if (action.kind === "Digivolve" && action.asLevel !== undefined) {
        const { asLevel, costOverride, placementCost, target, onto, virtualBase } = action;
        const spec = createSpec({ asLevel, filters: [target?.filter, getOntoFilter(onto)] });
        if (spec !== undefined) {
          return {
            ...spec,
            ...(virtualBase !== undefined && { asColors: virtualBase.colors }),
            ...(costOverride !== undefined && { costOverride }),
            ...(placementCost !== undefined && { placementCost }),
          };
        }
      }
    }
  }
  return undefined;
}

function getOntoFilter(onto: (Filter & { filter?: Filter }) | undefined): Filter | undefined {
  return onto?.filter ?? onto;
}

type SpecParams = { asLevel: number; filters: readonly (Filter | undefined)[] };

function createSpec({ asLevel, filters }: SpecParams): TamerOntoDigivolveSpec | undefined {
  const tamer = filters.find((filter) => filter?.kind?.includes("Tamer"));
  if (tamer === undefined) {
    return undefined;
  }
  const baseNames = tamer.nameOrTrait?.flatMap(({ tokens }) => tokens) ?? [];
  return {
    asLevel,
    ...(tamer.colors?.length && { baseColors: [...tamer.colors] }),
    ...(baseNames.length > 0 && { baseNames }),
  };
}
