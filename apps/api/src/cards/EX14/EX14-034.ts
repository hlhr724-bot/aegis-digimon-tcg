import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { CardEffect, CompiledCard } from "@aegis/shared/effects/ir/card";
import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import { registerIrCard } from "#api/engine/effects/interpreter";

const opponentDigimonOrTamer: Filter = { controller: "opponent", kind: ["Digimon", "Tamer"] };

const suspendThenDelete: Action[] = [
  {
    kind: "Suspend",
    effectTextPart: "You may suspend 1 of your opponent's Digimon or Tamers.",
    target: { filter: opponentDigimonOrTamer, count: 1 },
    optional: true,
  },
  {
    kind: "Delete",
    effectTextPart: "Then, you may delete 1 of their lowest DP Digimon.",
    target: { filter: { controller: "opponent", kind: ["Digimon"], superlative: "lowestDP" }, count: 1 },
    optional: true,
  },
];

function buildSuspendThenDeleteEffect(trigger: "OnPlay" | "WhenDigivolving" | "Counter"): CardEffect {
  return {
    trigger,
    frequency: "OncePerTurn",
    sharedUseKey: "rosemon-suspend-then-delete",
    actions: suspendThenDelete,
  };
}

export const compiled: CompiledCard = {
  effects: [
    buildSuspendThenDeleteEffect("OnPlay"),
    buildSuspendThenDeleteEffect("WhenDigivolving"),
    buildSuspendThenDeleteEffect("Counter"),
    {
      trigger: "AllTurns",
      actions: [
        {
          kind: "SubTrigger",
          event: "whenSuspended",
          sourceFilter: opponentDigimonOrTamer,
          actions: [
            {
              kind: "CostGatedBlock",
              effectTextPart:
                "When any of your opponent's Digimon or Tamers suspend, by placing this Digimon's top stacked card as its bottom digivolution card, you may return 1 of their suspended Digimon or Tamers to the bottom of the deck.",
              cost: {
                kind: "placeOwnTopAtStackBottom",
                target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
                raw: "By placing this Digimon's top stacked card as its bottom digivolution card",
              },
              optional: true,
              actions: [
                {
                  kind: "Return",
                  effectTextPart: "you may return 1 of their suspended Digimon or Tamers to the bottom of the deck.",
                  target: { filter: { ...opponentDigimonOrTamer, suspended: true }, count: 1 },
                  to: "deckBottom",
                  optional: true,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  coverage: "full",
  residual: [],
  digivolutionRequirement: [{ level: 5, traits: ["CS"], cost: 3, isAlternate: true }],
};

registerIrCard("EX14-034", compiled);
