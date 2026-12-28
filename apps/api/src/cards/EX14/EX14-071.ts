import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { Filter, Target } from "@aegis/shared/effects/ir/filters/filter";
import { registerIrCard } from "#api/engine/effects/interpreter";

const self: Target = { filter: { isSelfRef: true }, count: 1, isSelf: true };
const lucemonDigimon: Filter = {
  controller: "mine",
  kind: ["Digimon"],
  nameOrTrait: [{ tokens: ["Lucemon"], match: "name" }],
};

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "Static",
      actions: [
        {
          kind: "Replacement",
          event: "wouldBePlayed",
          sourceFilter: { isSelfRef: true },
          actions: [
            {
              kind: "Replacement",
              event: "wouldBePlayed",
              mode: "reduceCost",
              amount: 2,
              raw: "reduce the cost by 2",
              condition: {
                kind: "youHave",
                filter: {
                  controllerDefault: "mine",
                  kind: ["Digimon"],
                  zone: ["battleArea", "breeding"],
                  nameOrTrait: [{ tokens: ["Lucemon"], match: "text" }],
                },
                raw: "you have a Digimon with [Lucemon] in its text on the field",
              },
            },
          ],
        },
      ],
    },
    {
      trigger: "YourTurn",
      actions: [
        {
          kind: "SubTrigger",
          event: "whenAttacking",
          sourceFilter: lucemonDigimon,
          actions: [
            {
              kind: "CostGatedBlock",
              optional: true,
              abortOnDecline: true,
              cost: { kind: "suspend", target: self },
              actions: [
                {
                  kind: "Digivolve",
                  target: { filter: lucemonDigimon, count: 1 },
                  into: { filter: lucemonDigimon, count: 1 },
                  from: ["hand", "trash"],
                  payCost: true,
                  costDelta: -2,
                  optional: true,
                },
              ],
            },
          ],
        },
      ],
    },
    {
      trigger: "Security",
      isSecurity: true,
      actions: [{ kind: "PlayWithoutCost", target: self, payCost: false }],
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("EX14-071", compiled);
