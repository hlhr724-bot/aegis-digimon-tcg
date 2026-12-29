import type { CompiledCard } from "@aegis/shared";
import { registerIrCard } from "../../engine/effects/interpreter.js";

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "Main",
      actions: [
        {
          effectTextPart:
            "[Main] Trash up to 3 cards in your hand. For each card trashed by this effect, ＜De-Digivolve 1＞ 1 of your opponent's Digimon. (Trash 1 card from the top of one of your opponent's Digimon. If it has no digivolution cards, or becomes a level 3 Digimon, you can't trash any more cards.)",
          kind: "Trash",
          target: {
            filter: {
              zone: "hand",
              controller: "mine",
            },
            count: 3,
            upTo: true,
            minimum: 1,
          },
          trackCount: "metalImpulseDiscarded",
        },
        {
          kind: "SelectBind",
          target: {
            filter: {
              controller: "opponent",
              kind: ["Digimon"],
            },
            count: 1,
            bindAs: "metalImpulseTarget",
          },
          condition: {
            kind: "namedCountAtLeast",
            countSource: "metalImpulseDiscarded",
            count: 1,
          },
        },
        {
          effectTextPart:
            "[Main] Trash up to 3 cards in your hand. For each card trashed by this effect, ＜De-Digivolve 1＞ 1 of your opponent's Digimon. (Trash 1 card from the top of one of your opponent's Digimon. If it has no digivolution cards, or becomes a level 3 Digimon, you can't trash any more cards.)",
          kind: "DeDigivolve",
          target: {
            filter: {
              controller: "opponent",
              kind: ["Digimon"],
            },
            count: 1,
            fromSelectionRef: "metalImpulseTarget",
          },
          amount: 1,
          scaling: {
            per: 1,
            unit: "namedCount",
            countSource: "metalImpulseDiscarded",
          },
          stopAtLevel: 3,
        },
        {
          effectTextPart: "Then, delete 1 of your opponent’s level 4 or lower Digimon.",
          kind: "Delete",
          target: {
            filter: {
              controller: "opponent",
              kind: ["Digimon"],
              levelComparison: {
                op: "lte",
                value: 4,
              },
            },
            count: 1,
          },
        },
      ],
    },
    {
      trigger: "Security",
      actions: [
        {
          kind: "ActivateMain",
        },
      ],
      isSecurity: true,
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BT9-107", compiled);
