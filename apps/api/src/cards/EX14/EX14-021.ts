import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "OnPlay",
      actions: [
        {
          kind: "Draw",
          controller: "mine",
          amount: 2,
          cost: {
            kind: "trash",
            target: {
              filter: {
                zone: "hand",
                controller: "mine",
                nameOrTrait: [
                  { tokens: ["Renamon", "Lilithmon"], match: "text" },
                  { tokens: ["Lust", "Onmyōjutsu", "Plug-In"], match: "trait" },
                ],
              },
              count: 1,
            },
            raw: "By trashing 1 card with [Renamon] or [Lilithmon] in its text or the [Lust], [Onmyōjutsu] or [Plug-In] trait from your hand",
          },
          optional: true,
          abortOnDecline: true,
        },
      ],
    },
    { trigger: "Static", actions: [], isInherited: true, keywords: [{ keyword: "Barrier", raw: "＜Barrier＞" }] },
  ],
  coverage: "full",
  residual: [],
  digivolutionRequirement: [
    { namesExact: ["Viximon"], cost: 0, isAlternate: true },
    { level: 2, traits: ["Lust"], cost: 0, isAlternate: true },
  ],
};

registerIrCard("EX14-021", compiled);
