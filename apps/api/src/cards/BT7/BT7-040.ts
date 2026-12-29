import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

const compiled: CompiledCard = {
  effects: [
    {
      trigger: "Static",
      actions: [
        {
          kind: "CostModifier",
          costType: "digivolve",
          mode: "set",
          amount: 0,
          handResident: true,
          target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
          duration: "permanent",
          scaling: { per: 1, unit: "security", floor: 1, filter: { controller: "mine" } },
        },
      ],
    },
    {
      trigger: "Main",
      frequency: "OncePerTurn",
      actions: [
        {
          kind: "ModifyDP",
          target: { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 },
          amount: -3000,
          duration: "forTheTurn",
          cost: {
            kind: "trash",
            target: { filter: { isSelfRef: true, zone: "digivolutionCards" }, count: 4, upTo: true, minimum: 1 },
            raw: "＜Digi-Burst up to 4＞",
          },
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BT7-040", compiled);
