import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { registerIrCard } from "#api/engine/effects/interpreter";
import { greedLeaveGuard } from "#api/cards/EX14/greedLeaveGuard";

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
              effectTextPart: "Add 1 card with [Barbamon] in its text",
              filter: { controllerDefault: "mine", nameOrTrait: [{ tokens: ["Barbamon"], match: "text" }] },
              count: 1,
              to: "hand",
            },
            {
              effectTextPart:
                "1 card with the [Evil], [Wizard], [Fallen Angel] or [Greed] trait among them to the hand.",
              filter: {
                controllerDefault: "mine",
                nameOrTrait: [{ tokens: ["Evil", "Wizard", "Fallen Angel", "Greed"], match: "trait" }],
              },
              count: 1,
              to: "hand",
            },
          ],
          rest: "deckBottom",
        },
        {
          kind: "Trash",
          effectTextPart: "Then, trash 1 card in your hand.",
          target: { filter: { controller: "mine", zone: "hand" }, count: 1 },
        },
      ],
    },
    greedLeaveGuard,
  ],
  coverage: "full",
  residual: [],
};

registerIrCard("EX14-038", compiled);
