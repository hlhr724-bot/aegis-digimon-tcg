import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "WhenDigivolving",
      actions: [
        {
          kind: "DeDigivolve",
          target: { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 },
          amount: 1,
          stopAtLevel: 3,
          condition: {
            kind: "anyOf",
            conditions: [
              {
                kind: "youHave",
                filter: { controllerDefault: "mine", nameOrTrait: [{ tokens: ["Kota Domoto"], match: "nameExact" }] },
              },
              {
                kind: "selfDigivolutionStackCountAtLeast",
                count: 2,
                filter: { nameOrTrait: [{ tokens: ["X Antibody"], match: "trait" }] },
              },
            ],
            raw: "you have [Kota Domoto] or this Digimon has 2 or more digivolution cards with the [X Antibody] trait",
          },
        },
      ],
    },
    {
      trigger: "EndOfYourTurn",
      actions: [
        {
          kind: "Attack",
          target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
          mandatory: true,
          cost: {
            kind: "place",
            target: {
              filter: {
                controller: "mine",
                kind: ["Digimon"],
                nameOrTrait: [{ tokens: ["X Antibody"], match: "trait" }],
              },
              count: 1,
              from: ["hand"],
            },
            raw: "by placing 1 Digimon card with the [X Antibody] trait from your hand as its bottom digivolution card",
            destination: "digivolutionStack",
            position: "bottom",
            host: "self",
          },
          optional: true,
          abortOnDecline: true,
          condition: {
            kind: "selfHasTrait",
            filter: { nameOrTrait: [{ tokens: ["X Antibody"], match: "trait" }] },
            raw: "this Digimon has the [X Antibody] trait",
          },
        },
      ],
      isInherited: true,
      frequency: "OncePerTurn",
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BD07-07", compiled);
