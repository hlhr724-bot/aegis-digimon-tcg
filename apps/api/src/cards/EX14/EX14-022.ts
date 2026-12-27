import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import { registerIrCard } from "#api/engine/effects/interpreter";

const opponentDigimon: Filter = { controller: "opponent", kind: ["Digimon"] };

const weakenOpponentDigimon: Action[] = [
  {
    kind: "GainKeyword",
    target: { filter: opponentDigimon, count: 1, bindAs: "weakenedDigimon" },
    keyword: { keyword: "SecurityAttack", amount: -1, raw: "＜Security A. -1＞" },
    duration: "untilOpponentTurnEnd",
  },
  {
    kind: "ModifyDP",
    target: { filter: {}, count: 1, fromSelectionRef: "weakenedDigimon" },
    amount: -3000,
    duration: "untilOpponentTurnEnd",
  },
];

export const compiled: CompiledCard = {
  effects: [
    { trigger: "Static", actions: [], keywords: [{ keyword: "Blocker", raw: "＜Blocker＞" }] },
    { trigger: "OnPlay", actions: weakenOpponentDigimon },
    { trigger: "OnDeletion", actions: weakenOpponentDigimon },
    {
      trigger: "AllTurns",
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
              target: { filter: opponentDigimon, count: 1 },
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
  digivolutionRequirement: [{ level: 3, names: ["Renamon"], cost: 2, isAlternate: true }],
};

registerIrCard("EX14-022", compiled);
