import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "YourTurn",
      actions: [
        {
          kind: "Aura",
          target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
          effect: { kind: "modifyDP", amount: 2000 },
          while: {
            kind: "allOf",
            conditions: [
              { kind: "selfHasTrait", filter: { nameOrTrait: [{ tokens: ["Wizard"], match: "trait" }] } },
              {
                kind: "youHave",
                filter: { zone: "battleArea", controllerDefault: "mine", kind: ["Digimon"], countMax: 1 },
              },
            ],
            raw: "you have no other Digimon in play and this Digimon has the [Wizard] trait",
          },
        },
      ],
      isInherited: true,
    },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BD05-01", compiled);
