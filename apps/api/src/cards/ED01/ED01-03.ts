import type { CardEffect, CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

function buildBorrowEffect(trigger: "WhenDigivolving" | "WhenAttacking"): CardEffect {
  return {
    trigger,
    frequency: "OncePerTurn",
    sharedUseKey: "archangel-when-attacking",
    actions: [
      {
        kind: "ActivateForeignEffect",
        zone: "digivolutionCards",
        fromTriggers: ["WhenAttacking"],
        filter: { kind: ["Digimon"], nameOrTrait: [{ tokens: ["Archangel"], match: "trait" }] },
        count: 1,
        asEffectOf: "this Digimon",
      },
    ],
  };
}

export const compiled: CompiledCard = {
  effects: [
    { trigger: "WhenDigivolving", actions: [{ kind: "Recover", amount: 1 }] },
    buildBorrowEffect("WhenDigivolving"),
    buildBorrowEffect("WhenAttacking"),
    {
      trigger: "Rule",
      actions: [
        {
          kind: "GrantStatic",
          target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
          grant: "trait",
          tokens: ["Angel"],
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("ED01-03", compiled);
