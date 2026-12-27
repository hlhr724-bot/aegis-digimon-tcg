import type { AssemblyMaterial } from "@aegis/shared/effects/ir/requirements/fusion";
import type { CardEffect, CompiledCard } from "@aegis/shared/effects/ir/card";
import { trashTopOrBottomSecurityCost } from "#api/cards/EX14/trashTopOrBottomSecurityCost";
import { registerIrCard } from "#api/engine/effects/interpreter";

function buildPlayEffect(trigger: "OnPlay" | "WhenDigivolving" | "Counter"): CardEffect {
  return {
    trigger,
    frequency: "OncePerTurn",
    sharedUseKey: "kuzuhamon-maid-mode-play-card",
    actions: [
      {
        kind: "PlayWithoutCost",
        effectTextPart:
          "you may play 1 play cost 5 or lower [Renamon] or [Kyubimon] text card from your hand or trash without paying the cost.",
        target: {
          filter: {
            controller: "mine",
            playCostLte: 5,
            nameOrTrait: [{ tokens: ["Renamon", "Kyubimon"], match: "text" }],
          },
          count: 1,
        },
        from: ["hand", "trash"],
        payCost: false,
        showsHandAndTrash: true,
        cost: trashTopOrBottomSecurityCost,
        payCostBeforeOptional: true,
        optional: true,
        abortOnDecline: true,
      },
    ],
  };
}

function buildAssemblyMaterial(level: number): AssemblyMaterial {
  return { level, names: ["Renamon", "Kyubimon", "Taomon"], count: 1 };
}

export const compiled: CompiledCard = {
  effects: [
    buildPlayEffect("OnPlay"),
    buildPlayEffect("WhenDigivolving"),
    buildPlayEffect("Counter"),
    {
      trigger: "AllTurns",
      frequency: "OncePerTurn",
      actions: [
        {
          kind: "SubTrigger",
          event: "whenSecurityRemoved",
          sourceFilter: { controller: "mine" },
          actions: [
            {
              kind: "UseOptionWithoutCost",
              filter: {
                controller: "mine",
                kind: ["Option"],
                nameOrTrait: [{ tokens: ["Onmyōjutsu", "Plug-In"], match: "trait" }],
              },
              from: ["trash", "underTamers"],
              payCost: false,
              optional: true,
            },
          ],
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
  digivolutionRequirement: [{ namesExact: ["Kuzuhamon", "Sakuyamon"], cost: 1, isAlternate: true }],
  assemblyRequirement: [{ reduceCost: 5, materials: [5, 4, 3].map(buildAssemblyMaterial) }],
};

registerIrCard("EX14-024", compiled);
