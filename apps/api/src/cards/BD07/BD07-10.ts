import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import { registerIrCard } from "#api/engine/effects/interpreter";

const herissmon: Filter = {
  controller: "mine",
  kind: ["Digimon"],
  nameOrTrait: [{ tokens: ["Herissmon"], match: "nameExact" }],
};

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "Static",
      actions: [
        {
          kind: "CostModifier",
          costType: "play",
          mode: "set",
          amount: 0,
          handResident: true,
          target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
          duration: "permanent",
          scaling: { per: 1, unit: "security", filter: { controller: "mine" } },
        },
      ],
    },
    {
      trigger: "Main",
      actions: [
        {
          kind: "CostGatedBlock",
          cost: {
            kind: "compound",
            orderPlacedCards: true,
            costs: [
              {
                kind: "place",
                target: {
                  filter: {
                    zone: "trash",
                    controller: "mine",
                    nameOrTrait: [{ tokens: ["Filmon"], match: "nameExact" }],
                  },
                  count: 1,
                  from: ["trash"],
                },
                underFilter: herissmon,
                destination: "digivolutionStack",
                position: "bottom",
                host: "target",
                bindHostAs: "bd0710Herissmon",
                raw: "By placing 1 [Filmon] and 1 [Stefilmon] from your trash as 1 of your [Herissmon]'s bottom digivolution cards",
              },
              {
                kind: "place",
                target: {
                  filter: {
                    zone: "trash",
                    controller: "mine",
                    nameOrTrait: [{ tokens: ["Stefilmon"], match: "nameExact" }],
                  },
                  count: 1,
                  from: ["trash"],
                },
                underFilter: herissmon,
                destination: "digivolutionStack",
                position: "bottom",
                host: { filter: { boundRef: "bd0710Herissmon" }, count: 1 },
              },
            ],
          },
          actions: [
            {
              kind: "Digivolve",
              target: { filter: herissmon, count: 1, fromSelectionRef: "bd0710Herissmon" },
              into: {
                controllerDefault: "mine",
                kind: ["Digimon"],
                nameOrTrait: [{ tokens: ["Rasenmon"], match: "name" }],
              },
              payCost: true,
              from: ["hand"],
              ignoreLevelRequirement: true,
              optional: true,
            },
          ],
          optional: true,
          abortOnDecline: true,
        },
      ],
    },
    {
      trigger: "Security",
      actions: [
        {
          effectTextPart: "[Security] You may play 1 [Herissmon] from your hand or trash without paying the cost.",
          kind: "PlayWithoutCost",
          target: {
            filter: { controller: "mine", nameOrTrait: [{ tokens: ["Herissmon"], match: "nameExact" }] },
            count: 1,
          },
          from: ["hand", "trash"],
          payCost: false,
          optional: true,
        },
        { kind: "AddToHandSelf" },
      ],
      isSecurity: true,
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BD07-10", compiled);
