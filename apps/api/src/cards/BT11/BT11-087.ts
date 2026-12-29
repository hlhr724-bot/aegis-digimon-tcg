import type { CompiledCard } from "@aegis/shared";
import { registerIrCard } from "../../engine/effects/interpreter.js";

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "OnPlay",
      actions: [
        { kind: "TrashTopDeck", controller: "mine", amount: 4 },
        {
          kind: "Return",
          target: {
            filter: {
              zone: "trash",
              controller: "mine",
              nameOrTrait: [{ tokens: ["Bagra Army"], match: "traitContains" }],
            },
            count: 2,
            upTo: true,
            minimum: 1,
          },
          to: "hand",
        },
        {
          effectTextPart:
            "Then, add up to 2 cards with [Bagra Army] in one of their traits from your trash to your hand, and place up to 2 Digimon cards with [Bagra Army] in their traits from your trash under 1 of your Tamers.",
          kind: "PlaceUnder",
          target: {
            filter: {
              zone: "trash",
              controller: "mine",
              kind: ["Digimon"],
              nameOrTrait: [{ tokens: ["Bagra Army"], match: "trait" }],
            },
            count: 2,
            upTo: true,
            minimum: 1,
          },
          underFilter: { controller: "mine", kind: ["Tamer"] },
          condition: { kind: "ifThisEffectActed", raw: "if you added cards to your hand" },
        },
      ],
    },
    {
      trigger: "OpponentsTurn",
      actions: [
        {
          kind: "SubTrigger",
          event: "whenMovedFromBreeding",
          sourceFilter: { controller: "opponent", kind: ["Digimon"] },
          actions: [
            {
              kind: "GainTriggeredEffect",
              target: { sourceRef: "triggerSubject", filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 },
              gainedTrigger: "whenAttacking",
              gainedActions: [{ kind: "GainMemory", amount: -3 }],
              duration: "forTheTurn",
              cost: {
                kind: "trash",
                target: { filter: { zone: "digivolutionCards", hostFilter: { isSelfRef: true } }, count: 1 },
              },
              optional: true,
              abortOnDecline: true,
            },
          ],
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BT11-087", compiled);
