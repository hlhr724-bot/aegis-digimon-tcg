import type { CompiledCard } from "@aegis/shared";
import { registerIrCard } from "../../engine/effects/interpreter.js";

const compiled: CompiledCard = {
  effects: [
    {
      trigger: "Static",
      actions: [],
      keywords: [{ keyword: "SecurityAttack", amount: 1, raw: "＜Security Attack +1＞" }],
    },
    {
      trigger: "Main",
      actions: [
        {
          kind: "TrashDigivolution",
          target: { filter: { isSelfRef: true, zone: "digivolutionCards" }, count: 2 },
          amount: 2,
          choose: true,
          optional: true,
          abortOnDecline: true,
        },
        {
          kind: "PlayWithoutCost",
          target: {
            filter: { controller: "mine", kind: ["Digimon"], colors: ["Purple"], levels: [3] },
            count: 1,
          },
          from: ["trash"],
          payCost: false,
          condition: { kind: "ifThisEffectActed" },
        },
      ],
      keywords: [{ keyword: "DigiBurst", amount: 2, raw: "＜Digi-Burst 2＞" }],
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("ST6-13", compiled);
