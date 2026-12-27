import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

const deleteLowestLevel: Action[] = [
  {
    kind: "Delete",
    target: { filter: { controller: "opponent", kind: ["Digimon"], superlative: "lowestLevel" }, count: 1 },
  },
];

export const compiled: CompiledCard = {
  effects: [
    { trigger: "Security", isSecurity: true, actions: deleteLowestLevel },
    { trigger: "WhenMoving", actions: deleteLowestLevel },
    { trigger: "OnPlay", actions: deleteLowestLevel },
    {
      trigger: "AllTurns",
      isBreeding: true,
      actions: [
        {
          kind: "Replacement",
          event: "wouldLeavePlay",
          mode: "prevent",
          sourceFilter: {
            controller: "mine",
            kind: ["Digimon"],
            nameOrTrait: [{ tokens: ["Lucemon"], match: "name" }],
          },
          affectsAll: true,
          actions: [{ kind: "MovePermanent", direction: "toBattle" }],
          optional: true,
        },
      ],
    },
    {
      trigger: "AllTurns",
      actions: [
        {
          kind: "Aura",
          target: {
            filter: { controller: "mine", kind: ["Digimon"], dp: { op: "eq", value: 0 } },
            count: "all",
          },
          effect: { kind: "restriction", restriction: "beDeleted" },
          while: {
            kind: "youHave",
            filter: {
              controllerDefault: "mine",
              kind: ["Digimon"],
              excludeColors: ["White"],
              nameOrTrait: [{ tokens: ["Lucemon"], match: "name" }],
            },
            raw: "you have a non-white Digimon with [Lucemon] in its name",
          },
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("EX14-065", compiled);
