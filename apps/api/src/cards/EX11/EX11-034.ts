import type { CompiledCard } from "@aegis/shared";
import { registerIrCard } from "../../engine/effects/interpreter.js";

const compiled: CompiledCard = {
  digivolutionRequirement: [{ level: 5, traits: ["Royal Base"], cost: 3, isAlternate: true }],
  effects: [
    {
      trigger: "OnPlay",
      actions: [
        {
          effectTextPart:
            "[On Play] [When Digivolving] [When Attacking] [Once Per Turn] You may place 1 [Royal Base] trait card from your hand or trash face up as the top or bottom security card.",
          kind: "SecurityManipulation",
          op: "addTopOrBottom",
          controller: "mine",
          source: {
            filter: {
              controllerDefault: "mine",
              zone: ["hand", "trash"],
              nameOrTrait: [{ tokens: ["Royal Base"], match: "trait" }],
            },
            count: 1,
            upTo: true,
          },
          amount: 1,
          faceUp: true,
          optional: true,
        },
        {
          effectTextPart:
            "Then, delete up to 8 play cost's total worth of your opponent's Digimon. For each of your face-up security cards, add 2 to this effect's play cost maximum.",
          kind: "DeleteBudget",
          minimum: 1,
          filter: {
            controller: "opponent",
            kind: ["Digimon"],
          },
          budget: 8,
          upTo: true,
          scaling: {
            per: 1,
            filter: {
              controller: "mine",
              faceUp: true,
            },
            unit: "security",
            budgetAdd: 2,
          },
        },
      ],
      frequency: "OncePerTurn",
      sharedUseKey: "ir-shared-0",
    },
    {
      trigger: "WhenDigivolving",
      actions: [
        {
          effectTextPart:
            "[On Play] [When Digivolving] [When Attacking] [Once Per Turn] You may place 1 [Royal Base] trait card from your hand or trash face up as the top or bottom security card.",
          kind: "SecurityManipulation",
          op: "addTopOrBottom",
          controller: "mine",
          source: {
            filter: {
              controllerDefault: "mine",
              zone: ["hand", "trash"],
              nameOrTrait: [{ tokens: ["Royal Base"], match: "trait" }],
            },
            count: 1,
            upTo: true,
          },
          amount: 1,
          faceUp: true,
          optional: true,
        },
        {
          effectTextPart:
            "Then, delete up to 8 play cost's total worth of your opponent's Digimon. For each of your face-up security cards, add 2 to this effect's play cost maximum.",
          kind: "DeleteBudget",
          minimum: 1,
          filter: {
            controller: "opponent",
            kind: ["Digimon"],
          },
          budget: 8,
          upTo: true,
          scaling: {
            per: 1,
            filter: {
              controller: "mine",
              faceUp: true,
            },
            unit: "security",
            budgetAdd: 2,
          },
        },
      ],
      frequency: "OncePerTurn",
      sharedUseKey: "ir-shared-0",
    },
    {
      trigger: "WhenAttacking",
      actions: [
        {
          effectTextPart:
            "[On Play] [When Digivolving] [When Attacking] [Once Per Turn] You may place 1 [Royal Base] trait card from your hand or trash face up as the top or bottom security card.",
          kind: "SecurityManipulation",
          op: "addTopOrBottom",
          controller: "mine",
          source: {
            filter: {
              controllerDefault: "mine",
              zone: ["hand", "trash"],
              nameOrTrait: [{ tokens: ["Royal Base"], match: "trait" }],
            },
            count: 1,
            upTo: true,
          },
          amount: 1,
          faceUp: true,
          optional: true,
        },
        {
          effectTextPart:
            "Then, delete up to 8 play cost's total worth of your opponent's Digimon. For each of your face-up security cards, add 2 to this effect's play cost maximum.",
          kind: "DeleteBudget",
          minimum: 1,
          filter: {
            controller: "opponent",
            kind: ["Digimon"],
          },
          budget: 8,
          upTo: true,
          scaling: {
            per: 1,
            filter: {
              controller: "mine",
              faceUp: true,
            },
            unit: "security",
            budgetAdd: 2,
          },
        },
      ],
      frequency: "OncePerTurn",
      sharedUseKey: "ir-shared-0",
    },
    {
      trigger: "WhenDigivolving",
      actions: [
        {
          kind: "PlayFromZone",
          target: {
            filter: {
              controllerDefault: "mine",
              nameOrTrait: [
                {
                  tokens: ["Royal Base"],
                  match: "text",
                },
              ],
            },
            count: 1,
          },
          from: ["hand"],
          payCost: true,
          costReductionScaling: {
            per: 1,
            unit: "security",
            filter: {
              controller: "mine",
              faceUp: true,
            },
          },
          optional: true,
        },
      ],
      frequency: "OncePerTurn",
      sharedUseKey: "ir-shared-1",
    },
    {
      trigger: "WhenAttacking",
      actions: [
        {
          kind: "PlayFromZone",
          target: {
            filter: {
              controllerDefault: "mine",
              nameOrTrait: [
                {
                  tokens: ["Royal Base"],
                  match: "text",
                },
              ],
            },
            count: 1,
          },
          from: ["hand"],
          payCost: true,
          costReductionScaling: {
            per: 1,
            unit: "security",
            filter: {
              controller: "mine",
              faceUp: true,
            },
          },
          optional: true,
        },
      ],
      frequency: "OncePerTurn",
      sharedUseKey: "ir-shared-1",
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("EX11-034", compiled);
