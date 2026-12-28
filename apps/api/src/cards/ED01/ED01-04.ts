import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "YourTurn",
      actions: [
        {
          kind: "GrantStatic",
          target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
          grant: "color",
          tokens: ["Black"],
        },
      ],
    },
    {
      trigger: "YourTurn",
      actions: [
        {
          kind: "Replacement",
          event: "wouldDigivolve",
          sourceFilter: { isSelfRef: true },
          into: {
            zone: "hand",
            controller: "mine",
            kind: ["Digimon"],
            nameOrTrait: [
              { tokens: ["Leomon"], match: "name" },
              { tokens: ["Boss"], match: "trait" },
            ],
          },
          condition: {
            kind: "opponentHas",
            filter: {
              controllerDefault: "opponent",
              kind: ["Digimon"],
              levelComparison: { op: "gte", value: 6 },
            },
            raw: "your opponent has a level 6 or higher Digimon",
          },
          actions: [
            {
              kind: "Replacement",
              event: "wouldDigivolve",
              mode: "reduceCost",
              amount: 2,
              raw: "reduce the digivolution cost by 2",
            },
          ],
        },
      ],
    },
    {
      trigger: "AllTurns",
      isInherited: true,
      actions: [
        {
          kind: "Aura",
          target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
          effect: { kind: "modifyDP", amount: 1000 },
          while: {
            kind: "anyOf",
            conditions: [
              { kind: "selfHasNameContaining", names: ["Leomon"] },
              { kind: "selfHasTrait", filter: { nameOrTrait: [{ tokens: ["Boss"], match: "trait" }] } },
            ],
            raw: "this Digimon with [Leomon] in its name or the [Boss] trait",
          },
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("ED01-04", compiled);
