import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

export const compiled: CompiledCard = {
  effects: [
    { trigger: "WhenDigivolving", actions: [], keywords: [{ keyword: "Blitz", raw: "＜Blitz＞" }] },
    {
      trigger: "YourTurn",
      actions: [
        {
          kind: "Aura",
          target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
          effect: { kind: "keyword", keyword: { keyword: "Piercing", raw: "＜Piercing＞" } },
          while: {
            kind: "selfTopHasText",
            filter: { nameOrTrait: [{ tokens: ["Blitz"], match: "text" }] },
            raw: "this Digimon with ＜Blitz＞ in its text",
          },
        },
      ],
      isInherited: true,
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BD05-02", compiled);
