import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "Main",
      actions: [
        {
          effectTextPart:
            "[Main] 1 of your [Lopmon] may digivolve into [Cherubimon] in the trash, ignoring digivolution requirements and without paying the cost.",
          kind: "Digivolve",
          target: {
            filter: {
              controller: "mine",
              kind: ["Digimon"],
              nameOrTrait: [{ tokens: ["Lopmon"], match: "nameExact" }],
            },
            count: 1,
          },
          into: { controllerDefault: "mine", nameOrTrait: [{ tokens: ["Cherubimon"], match: "nameExact" }] },
          payCost: false,
          from: ["trash"],
          ignoreRequirements: true,
          optional: true,
          bindResultAs: "bd0709Cherubimon",
        },
        {
          effectTextPart: "The Digimon this effect digivolved gains ＜Blocker＞ until your opponent's turn ends.",
          kind: "GainKeyword",
          target: { filter: { boundRef: "bd0709Cherubimon" }, count: 1 },
          keyword: { keyword: "Blocker", raw: "＜Blocker＞" },
          duration: "untilOpponentTurnEnd",
        },
      ],
    },
    {
      trigger: "Security",
      actions: [
        {
          effectTextPart: "[Security] You may play 1 [Lopmon] from your hand or trash without paying the cost.",
          kind: "PlayWithoutCost",
          target: {
            filter: { controller: "mine", nameOrTrait: [{ tokens: ["Lopmon"], match: "nameExact" }] },
            count: 1,
          },
          from: ["hand", "trash"],
          payCost: false,
          optional: true,
        },
        { kind: "AddToHandSelf" },
      ],
      isSecurity: true,
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BD07-09", compiled);
