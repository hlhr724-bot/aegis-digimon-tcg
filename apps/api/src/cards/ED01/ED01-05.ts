import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

export const compiled: CompiledCard = {
  effects: [
    { trigger: "Static", actions: [], keywords: [{ keyword: "Blocker", raw: "＜Blocker＞" }] },
    {
      trigger: "OnPlay",
      actions: [
        {
          kind: "Restrict",
          target: { filter: { controller: "mine", kind: ["Digimon"], keywords: ["Blocker"] }, count: 1 },
          restriction: "beReturned",
          byOpponentEffectsOnly: true,
          duration: "untilOpponentTurnEnd",
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("ED01-05", compiled);
