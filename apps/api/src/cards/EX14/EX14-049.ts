import type { CardEffect, CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

function buildDiscardEffect(trigger: "WhenDigivolving" | "OnDeletion"): CardEffect {
  return {
    trigger,
    cost: {
      kind: "trash",
      optional: true,
      target: { filter: { zone: "hand", controller: "mine" }, count: 1 },
      raw: "By trashing 1 card in your hand",
    },
    actions: [
      {
        kind: "Trash",
        effectTextPart: "your opponent may trash 1 Digimon card in their hand.",
        target: { filter: { controller: "opponent", zone: "hand", kind: ["Digimon"] }, count: 1 },
        chooser: "opponent",
        optional: true,
      },
      {
        kind: "SecurityManipulation",
        effectTextPart: "If this effect didn't have them trash, they add their top security card to the hand.",
        op: "toHand",
        controller: "opponent",
        amount: 1,
        condition: { kind: "ifThisEffectDidNotAct", raw: "this effect didn't have them trash" },
      },
    ],
  };
}

export const compiled: CompiledCard = {
  effects: [
    buildDiscardEffect("WhenDigivolving"),
    buildDiscardEffect("OnDeletion"),
    {
      trigger: "AllTurns",
      frequency: "OncePerTurn",
      actions: [
        {
          kind: "SubTrigger",
          event: "whenHandTrashed",
          fireCondition: { kind: "triggerHandTrashedSeat", seat: "opponent" },
          actions: [
            {
              kind: "PlayWithoutCost",
              effectTextPart:
                "you may play 1 level 4 or lower [Evil], [Wizard] or [Greed] trait Digimon card from your trash without paying the cost.",
              target: {
                filter: {
                  controller: "mine",
                  kind: ["Digimon"],
                  levelComparison: { op: "lte", value: 4 },
                  nameOrTrait: [{ tokens: ["Evil", "Wizard", "Greed"], match: "trait" }],
                },
                count: 1,
              },
              from: ["trash"],
              payCost: false,
              optional: true,
            },
          ],
        },
      ],
    },
    {
      trigger: "WhenAttacking",
      frequency: "OncePerTurn",
      isInherited: true,
      actions: [
        {
          kind: "Trash",
          effectTextPart: "Your opponent may trash 1 card in their hand.",
          target: { filter: { controller: "opponent", zone: "hand" }, count: 1 },
          chooser: "opponent",
          optional: true,
        },
        {
          kind: "SecurityManipulation",
          effectTextPart: "If this effect didn't trash, they add their top security card to the hand.",
          op: "toHand",
          controller: "opponent",
          amount: 1,
          condition: { kind: "ifThisEffectDidNotAct", raw: "this effect didn't trash" },
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("EX14-049", compiled);
