import type { CompiledCard } from "@aegis/shared";
import { registerIrCard } from "../../engine/effects/interpreter.js";

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "Static",
      actions: [
        {
          kind: "Replacement",
          event: "wouldBePlayed",
          sourceFilter: { controllerDefault: "mine", isSelfRef: true },
          actions: [
            {
              kind: "Replacement",
              event: "wouldBePlayed",
              mode: "reduceCost",
              amount: 1,
              amountFromPaidCost: true,
              raw: "reduce the cost by 1",
              cost: {
                kind: "return",
                target: {
                  filter: {
                    zone: "trash",
                    controller: "mine",
                    nameOrTrait: [
                      {
                        tokens: ["Unidentified"],
                        match: "trait",
                      },
                      {
                        tokens: ["Diaboromon"],
                        match: "text",
                        orPrevious: true,
                      },
                    ],
                  },
                  count: 13,
                  upTo: true,
                  from: ["trash"],
                },
                to: "deckBottom",
                raw: "by placing up to 13 cards with the [Unidentified] trait or [Diaboromon] in its text from your trash at the bottom of your deck",
              },
              optional: true,
              abortOnDecline: true,
              scaling: {
                per: 1,
                filter: {
                  zone: "trash",
                  controllerDefault: "mine",
                  nameOrTrait: [
                    { tokens: ["Unidentified"], match: "trait" },
                    { tokens: ["Diaboromon"], match: "text", orPrevious: true },
                  ],
                },
                unit: "cards",
              },
            },
          ],
        },
      ],
    },
    {
      trigger: "Static",
      actions: [],
      keywords: [
        {
          keyword: "Rush",
          raw: "＜Rush＞",
        },
      ],
    },
    {
      trigger: "Static",
      actions: [],
      keywords: [
        {
          keyword: "Blocker",
          raw: "＜Blocker＞",
        },
      ],
    },
    {
      trigger: "Static",
      actions: [],
      keywords: [
        {
          keyword: "Reboot",
          raw: "＜Reboot＞",
        },
      ],
    },
    {
      trigger: "OnPlay",
      actions: [
        {
          kind: "DeleteBudget",
          minimum: 1,
          filter: {
            controller: "opponent",
            kind: ["Digimon"],
          },
          budget: 15,
          upTo: true,
          raw: "Delete any of your opponent's Digimon with total play costs up to 15.",
        },
      ],
    },
    {
      trigger: "WhenDigivolving",
      actions: [
        {
          kind: "DeleteBudget",
          minimum: 1,
          filter: {
            controller: "opponent",
            kind: ["Digimon"],
          },
          budget: 15,
          upTo: true,
          raw: "Delete any of your opponent's Digimon with total play costs up to 15.",
        },
      ],
    },
    {
      trigger: "YourTurn",
      actions: [
        {
          kind: "GrantCanAttackUnsuspended",
          target: {
            filter: {
              isSelfRef: true,
            },
            count: 1,
            isSelf: true,
          },
          duration: "permanent",
          raw: "This Digimon can attack your opponent's unsuspended Digimon.",
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BT17-060", compiled);
