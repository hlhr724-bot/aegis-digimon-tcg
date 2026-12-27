import type { CardEffect, CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";
import { greedLeaveGuard } from "#api/cards/EX14/greedLeaveGuard";

function buildDiscardEffect(trigger: "OnPlay" | "WhenDigivolving"): CardEffect {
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
        effectTextPart: "your opponent may trash 1 Tamer card or Option card in their hand.",
        target: { filter: { controller: "opponent", zone: "hand", kind: ["Tamer", "Option"] }, count: 1 },
        chooser: "opponent",
        optional: true,
      },
      {
        kind: "GainMemory",
        effectTextPart: "If this effect didn't have them trash, gain 1 memory.",
        amount: 1,
        condition: { kind: "ifThisEffectDidNotAct", raw: "this effect didn't have them trash" },
      },
    ],
  };
}

export const compiled: CompiledCard = {
  effects: [
    buildDiscardEffect("OnPlay"),
    buildDiscardEffect("WhenDigivolving"),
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
              kind: "Draw",
              effectTextPart: "When your opponent's hand is trashed from, ＜Draw 1＞.",
              controller: "mine",
              amount: 1,
            },
          ],
        },
      ],
    },
    greedLeaveGuard,
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("EX14-045", compiled);
