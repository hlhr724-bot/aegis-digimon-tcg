import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "WhenDigivolving",
      actions: [
        {
          effectTextPart:
            "[When Digivolving] If the number of this Digimon's digivolution cards is 1, you may place up to 2 level 4 or lower yellow Digimon cards from your hand as this Digimon's bottom digivolution cards.",
          kind: "PlaceUnder",
          target: {
            filter: {
              controller: "mine",
              kind: ["Digimon"],
              colors: ["Yellow"],
              levelComparison: { op: "lte", value: 4 },
            },
            from: ["hand"],
            count: 2,
            upTo: true,
          },
          underFilter: { isSelfRef: true },
          position: "bottom",
          order: "any",
          optional: true,
          trackCount: "stefilmonPlaced",
          condition: { kind: "selfDigivolutionCountExactly", value: 1 },
        },
        {
          effectTextPart:
            "Then, to 1 of your opponent's Digimon, give -3000 DP for the turn for each placed Digimon card.",
          kind: "ModifyDP",
          target: { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 },
          amount: -3000,
          duration: "forTheTurn",
          scaling: { per: 1, unit: "namedCount", countSource: "stefilmonPlaced" },
          condition: { kind: "namedCountAtLeast", countSource: "stefilmonPlaced", count: 1 },
        },
      ],
    },
    {
      trigger: "AllTurns",
      actions: [
        {
          kind: "SubTrigger",
          event: "onDigiBurstCardDiscarded",
          sourceFilter: { isSelfRef: true },
          actions: [
            {
              kind: "GainKeyword",
              target: { filter: { controller: "mine", kind: ["Digimon"] }, count: 1 },
              keyword: { keyword: "SecurityAttack", amount: 1, raw: "＜Security A. +1＞" },
              duration: "forTheTurn",
            },
          ],
          raw: "When ＜Digi-Burst＞ trashes this card, 1 of your Digimon gains ＜Security A. +1＞ for the turn",
        },
      ],
      isInherited: true,
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BD07-04", compiled);
