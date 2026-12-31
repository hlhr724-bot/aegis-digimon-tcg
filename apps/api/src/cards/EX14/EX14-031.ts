import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { Filter, Target } from "@aegis/shared/effects/ir/filters/filter";
import type { Condition } from "@aegis/shared/effects/ir/predicates/conditions";
import { registerIrCard } from "#api/engine/effects/interpreter";

const self: Target = { filter: { isSelfRef: true }, count: 1, isSelf: true };
const cyberSleuthDigimon: Filter = { kind: ["Digimon"], nameOrTrait: [{ tokens: ["CS"], match: "trait" }] };
const opponentDigimonOrTamer: Target = {
  filter: { controller: "opponent", kind: ["Digimon", "Tamer"] },
  count: 1,
};
const hostHasCyberSleuthTrait: Condition = {
  kind: "selfHasTrait",
  filter: { nameOrTrait: [{ tokens: ["CS"], match: "trait" }] },
  raw: "this [CS] trait Digimon",
};

const suspendThenLock: Action[] = [
  {
    kind: "Suspend",
    effectTextPart: "Suspend 1 of your opponent's Digimon or Tamers.",
    target: opponentDigimonOrTamer,
  },
  {
    kind: "Restrict",
    effectTextPart: "Then, 1 of their Digimon or Tamers can't unsuspend until their turn ends.",
    target: opponentDigimonOrTamer,
    restriction: "unsuspend",
    duration: "untilOpponentTurnEnd",
  },
];

export const compiled: CompiledCard = {
  effects: [
    { trigger: "OnPlay", actions: suspendThenLock },
    { trigger: "WhenDigivolving", actions: suspendThenLock },
    {
      trigger: "AllTurns",
      frequency: "OncePerTurn",
      actions: [
        {
          kind: "SubTrigger",
          event: "onAddDigivolutionCards",
          sourceFilter: { isSelfRef: true },
          requireByEffect: true,
          addedDigivolutionCardFilter: cyberSleuthDigimon,
          actions: [
            {
              kind: "Digivolve",
              effectTextPart:
                "this Digimon may digivolve into a [CS] trait Digimon card in the hand without paying the cost.",
              target: self,
              into: { ...cyberSleuthDigimon, controller: "mine", zone: "hand" },
              from: ["hand"],
              payCost: false,
              optional: true,
            },
          ],
        },
      ],
    },
    {
      trigger: "YourTurn",
      isInherited: true,
      actions: [
        {
          kind: "GainKeyword",
          target: self,
          keyword: { keyword: "Engage", raw: "＜Engage＞" },
          duration: "permanent",
          condition: hostHasCyberSleuthTrait,
        },
      ],
    },
    {
      trigger: "EndOfYourTurn",
      isInherited: true,
      condition: hostHasCyberSleuthTrait,
      description: "＜Engage＞: at the end of this turn, this Digimon may attack.",
      actions: [{ kind: "Attack", target: self, optional: true }],
    },
  ],
  coverage: "full",
  residual: [],
  digivolutionRequirement: [{ level: 4, traits: ["CS"], cost: 3, isAlternate: true }],
};

registerIrCard("EX14-031", compiled);
