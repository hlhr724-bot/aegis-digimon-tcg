import type { CompiledCard, Filter } from "@aegis/shared";
import { registerIrCard } from "../../engine/effects/interpreter.js";

const bloom: Filter = {
  controllerDefault: "mine",
  kind: ["Digimon"],
  suspended: true,
  nameOrTrait: [{ tokens: ["Vegetation", "Plant", "Fairy"], match: "traitContains" }],
};
const suspendedDigimon: Filter = { controllerDefault: "mine", kind: ["Digimon"], suspended: true };
const self = { filter: { isSelfRef: true }, count: 1, isSelf: true };
const compiled: CompiledCard = {
  effects: [
    {
      trigger: "WhenDigivolving",
      actions: [
        {
          effectTextPart: "[When Digivolving] You may suspend 1 of your Digimon.",
          kind: "Suspend",
          target: { filter: { controller: "mine", kind: ["Digimon"] }, count: 1 },
          optional: true,
        },
        {
          effectTextPart:
            "Then, gain 1 memory for each suspended Digimon with [Vegetation] or [Fairy] in their traits you have in play. If you gain 2 or more memory by this effect, unsuspend this Digimon and it gains ＜Piercing＞ for the turn.",
          kind: "GainMemory",
          amount: 1,
          scaling: { per: 1, unit: "cards", filter: bloom },
        },
        {
          kind: "ConditionalBranch",
          condition: { kind: "permanentCount", op: "gte", value: 2, filter: bloom },
          ifTrue: [
            {
              kind: "Unsuspend",
              target: self,
            },
            {
              kind: "GainKeyword",
              target: self,
              keyword: { keyword: "Piercing" },
              duration: "forTheTurn",
            },
          ],
        },
      ],
    },
    {
      trigger: "YourTurn",
      actions: [
        {
          kind: "ModifyDP",
          target: self,
          amount: 2000,
          duration: "forTheTurn",
          scaling: { per: 2, unit: "cards", filter: suspendedDigimon },
        },
        {
          kind: "GainKeyword",
          target: self,
          keyword: { keyword: "SecurityAttack", amount: 1 },
          duration: "forTheTurn",
          scaling: { per: 2, unit: "cards", filter: suspendedDigimon },
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
};

export { compiled };
registerIrCard("BT10-057", compiled);
