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
          kind: "ModifyDP",
          target: { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 },
          amount: -3000,
          duration: "forTheTurn",
        },
        { kind: "ModifySecurityDP", controller: "opponent", amount: -3000, duration: "forTheTurn" },
      ],
      keywords: [{ keyword: "DigiBurst", amount: 2, raw: "＜Digi-Burst 2＞" }],
    },
    {
      trigger: "AllTurns",
      actions: [
        {
          kind: "Replacement",
          event: "wouldBeDeleted",
          mode: "prevent",
          leaveCause: "byOpponentEffect",
          sourceFilter: { isSelfRef: true },
          cost: { kind: "trashSecurityTop", raw: "by trashing your top security card" },
          optional: true,
          raw: "When your opponent's effect would delete this Digimon, by trashing your top security card, it isn't deleted",
        },
      ],
      frequency: "OncePerTurn",
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BD07-05", compiled);
