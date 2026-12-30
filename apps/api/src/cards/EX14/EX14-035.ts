import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

const deleteThenBoost: Action[] = [
  {
    kind: "Delete",
    effectTextPart: "Delete 1 of your opponent's level 4 or lower Digimon.",
    target: {
      filter: { controller: "opponent", kind: ["Digimon"], levelComparison: { op: "lte", value: 4 } },
      count: 1,
    },
  },
  {
    kind: "ModifyDP",
    effectTextPart: "Then, 1 of your Digimon gets +3000 DP until your turn ends.",
    target: { filter: { controller: "mine", kind: ["Digimon"] }, count: 1 },
    amount: 3000,
    duration: "untilYourTurnEnd",
  },
];

export const compiled: CompiledCard = {
  effects: [
    { trigger: "Static", actions: [], keywords: [{ keyword: "Blocker" }, { keyword: "Retaliation" }] },
    { trigger: "OnPlay", actions: deleteThenBoost },
    { trigger: "WhenDigivolving", actions: deleteThenBoost },
    {
      trigger: "OpponentsTurn",
      isInherited: true,
      frequency: "OncePerTurn",
      actions: [
        {
          kind: "SubTrigger",
          event: "whenSuspended",
          sourceFilter: { controller: "mine", kind: ["Digimon"] },
          effectTextPart: "When any of your Digimon suspend, trash your opponent's top security card.",
          actions: [{ kind: "SecurityManipulation", op: "trashTop", controller: "opponent", amount: 1 }],
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
  digivolutionRequirement: [{ level: 4, colors: ["Black"], texts: ["Blocker"], cost: 3, isAlternate: true }],
};

registerIrCard("EX14-035", compiled);
