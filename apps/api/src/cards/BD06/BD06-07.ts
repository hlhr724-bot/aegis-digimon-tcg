import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";

const trashToDraw: Action[] = [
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
            { tokens: ["Mamemon"], match: "name" },
            { tokens: ["Mutant"], match: "trait" },
          ],
        },
        count: 1,
      },
      raw: "By trashing 1 card with [Mamemon] in its name or the [Mutant] trait from your hand",
    },
    optional: true,
    abortOnDecline: true,
  },
];

export const compiled: CompiledCard = {
  effects: [
    { trigger: "OnPlay", actions: trashToDraw },
    { trigger: "WhenDigivolving", actions: trashToDraw },
    {
      trigger: "Rule",
      actions: [
        {
          kind: "GrantStatic",
          target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
          grant: "name",
          tokens: ["Mamemon"],
        },
      ],
    },
    { trigger: "Static", isInherited: true, actions: [], keywords: [{ keyword: "Reboot", raw: "＜Reboot＞" }] },
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("BD06-07", compiled);
