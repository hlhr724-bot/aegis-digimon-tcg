import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { trashTopOrBottomSecurityCost } from "#api/cards/EX14/trashTopOrBottomSecurityCost";
import { registerIrCard } from "#api/engine/effects/interpreter";

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "WhenDigivolving",
      actions: [
        {
          kind: "UseOptionWithoutCost",
          effectTextPart:
            "you may use 1 [Onmyōjutsu] or [Plug-In] trait Option card from your hand or under your Tamers without paying the cost.",
          filter: {
            controller: "mine",
            kind: ["Option"],
            nameOrTrait: [{ tokens: ["Onmyōjutsu", "Plug-In"], match: "trait" }],
          },
          from: ["hand", "underTamers"],
          payCost: false,
          cost: trashTopOrBottomSecurityCost,
          payCostBeforeOptional: true,
          optional: true,
          abortOnDecline: true,
        },
      ],
    },
    {
      trigger: "AllTurns",
      frequency: "OncePerTurn",
      actions: [
        {
          kind: "SubTrigger",
          event: "whenSecurityRemoved",
          sourceFilter: { controller: "mine" },
          actions: [
            {
              kind: "ModifyDP",
              target: { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 },
              amount: -5000,
              duration: "forTheTurn",
            },
          ],
        },
      ],
    },
    {
      trigger: "EndOfAttack",
      frequency: "OncePerTurn",
      isInherited: true,
      actions: [
        {
          kind: "Unsuspend",
          target: {
            filter: {
              controller: "mine",
              kind: ["Digimon"],
              nameOrTrait: [{ tokens: ["Sakuyamon"], match: "name" }],
            },
            count: 1,
          },
          cost: {
            kind: "trash",
            target: { filter: { controller: "mine", zone: "security", position: "top" }, count: 1 },
            raw: "By trashing your top security card",
          },
          optional: true,
          abortOnDecline: true,
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
  digivolutionRequirement: [{ level: 4, traits: ["Mysterious Beast"], cost: 3, isAlternate: true }],
};

registerIrCard("EX14-023", compiled);
