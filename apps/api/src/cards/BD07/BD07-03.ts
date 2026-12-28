import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "Main",
      actions: [
        {
          kind: "TrashDigivolution",
          target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
          amount: 2,
          choose: true,
          abortOnDecline: true,
          raw: "＜Digi-Burst 2＞",
        },
        {
          kind: "PlayWithoutCost",
          target: {
            filter: { controller: "mine", nameOrTrait: [{ tokens: ["Koga Kurusu"], match: "nameExact" }] },
            count: 1,
          },
          from: ["hand"],
          payCost: false,
          condition: {
            kind: "youHaveNone",
            filter: { controllerDefault: "mine", nameOrTrait: [{ tokens: ["Koga Kurusu"], match: "nameExact" }] },
            raw: "you don't have [Koga Kurusu]",
          },
          optional: true,
        },
      ],
      keywords: [{ keyword: "DigiBurst", amount: 2, raw: "＜Digi-Burst 2＞" }],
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
              kind: "ModifyDP",
              target: { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 },
              amount: -2000,
              duration: "forTheTurn",
            },
          ],
          raw: "When ＜Digi-Burst＞ trashes this card, 1 of your opponent's Digimon gets -2000 DP for the turn",
        },
      ],
      isInherited: true,
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BD07-03", compiled);
