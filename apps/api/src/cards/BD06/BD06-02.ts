import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

const gainBlocker: Action[] = [
  {
    kind: "GainKeyword",
    target: { filter: { controller: "mine", kind: ["Digimon"] }, count: 1 },
    keyword: { keyword: "Blocker", raw: "＜Blocker＞" },
    duration: "untilOpponentTurnEnd",
    cost: {
      kind: "securityToHand",
      controller: "mine",
      count: 1,
      raw: "By adding your top security card to the hand",
    },
    optional: true,
    abortOnDecline: true,
  },
];

export const compiled: CompiledCard = {
  effects: [
    { trigger: "OnPlay", actions: gainBlocker },
    { trigger: "WhenDigivolving", actions: gainBlocker },
    {
      trigger: "YourTurn",
      frequency: "OncePerTurn",
      isInherited: true,
      actions: [
        {
          kind: "SubTrigger",
          event: "whenSecurityRemoved",
          sourceFilter: { controller: "mine" },
          actions: [
            {
              kind: "ModifyDP",
              target: { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 },
              amount: -2000,
              duration: "forTheTurn",
            },
          ],
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BD06-02", compiled);
