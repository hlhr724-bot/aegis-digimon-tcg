import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { Target } from "@aegis/shared/effects/ir/filters/filter";
import { registerIrCard } from "#api/engine/effects/interpreter";

const self: Target = { filter: { isSelfRef: true }, count: 1, isSelf: true };

const digivolveDigimon: Action = {
  kind: "Digivolve",
  target: { filter: { controller: "mine", kind: ["Digimon"] }, count: 1 },
  into: {
    filter: {
      controller: "mine",
      kind: ["Digimon"],
      nameOrTrait: [
        { tokens: ["Creepymon"], match: "text" },
        { tokens: ["Wrath"], match: "trait" },
      ],
    },
    count: 1,
  },
  from: ["trash"],
  payCost: true,
  costDelta: -1,
};

const digivolveThisTamer: Action = {
  kind: "Digivolve",
  target: self,
  into: {
    filter: { controller: "mine", kind: ["Digimon"], nameOrTrait: [{ tokens: ["Creepymon"], match: "nameExact" }] },
    count: 1,
  },
  from: ["trash"],
  payCost: true,
  costOverride: 4,
  ignoreRequirements: true,
};

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "StartOfYourMainPhase",
      actions: [
        {
          kind: "GainMemory",
          amount: 1,
          condition: { kind: "opponentHas", filter: { controller: "opponent", kind: ["Digimon"] } },
        },
      ],
    },
    {
      trigger: "YourTurn",
      frequency: "OncePerTurn",
      actions: [
        {
          kind: "SubTrigger",
          event: "onDiscardLibrary",
          sourceFilter: { controller: "opponent" },
          actions: [
            {
              kind: "Modal",
              choose: 1,
              optional: true,
              labels: [
                "Digivolve 1 of your Digimon into a card in the trash with the cost reduced by 1",
                "Digivolve this Tamer into [Creepymon] in the trash for a cost of 4",
              ],
              options: [[digivolveDigimon], [digivolveThisTamer]],
              optionConditions: [null, { kind: "zoneCount", seat: "opponent", zone: "trash", op: "gte", value: 20 }],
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

registerIrCard("EX14-073", compiled);
