import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "OnPlay",
      actions: [
        {
          kind: "RevealAdd",
          revealCount: 3,
          add: [
            {
              filter: { controllerDefault: "mine", nameOrTrait: [{ tokens: ["Koga Kurusu"], match: "nameExact" }] },
              count: 1,
              to: "hand",
              effectTextPart: "Add 1 [Koga Kurusu]",
            },
            {
              filter: {
                controllerDefault: "mine",
                kind: ["Digimon"],
                nameOrTrait: [{ tokens: ["Mammal", "Beastkin", "Mysterious Beast"], match: "trait" }],
              },
              count: 1,
              to: "hand",
              effectTextPart:
                "and 1 Digimon card with the [Mammal], [Beastkin] or [Mysterious Beast] trait among them to the hand.",
            },
          ],
          rest: "deckBottom",
        },
      ],
    },
    {
      trigger: "AllTurns",
      actions: [
        {
          kind: "SubTrigger",
          event: "onDigiBurstCardDiscarded",
          sourceFilter: { isSelfRef: true },
          actions: [
            {
              kind: "ModifyDP",
              target: { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 },
              amount: -2000,
              duration: "forTheTurn",
            },
          ],
          raw: "When ＜Digi-Burst＞ trashes this card, 1 of your opponent's Digimon gets -2000 DP for the turn",
        },
      ],
      isInherited: true,
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BD07-02", compiled);
