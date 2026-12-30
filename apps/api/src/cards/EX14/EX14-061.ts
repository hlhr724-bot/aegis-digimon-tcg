import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { DnaDigivolveRequirement } from "@aegis/shared/effects/ir/requirements/fusion";
import { registerIrCard } from "#api/engine/effects/interpreter";

const digivolveFromTrash: Action = {
  kind: "Digivolve",
  condition: {
    kind: "allOf",
    conditions: [
      { kind: "triggerPlayedOrDigivolvedByEffect" },
      {
        kind: "youHaveNone",
        filter: {
          controller: "mine",
          kind: ["Digimon"],
          nameOrTrait: [{ tokens: ["Enmamon"], match: "nameExact" }],
        },
      },
    ],
  },
  target: {
    filter: { controller: "mine", kind: ["Digimon"], nameOrTrait: [{ tokens: ["TB"], match: "trait" }] },
    count: 1,
  },
  into: { isSelfRef: true },
  payCost: false,
  optional: true,
};

const returnOrDeleteLowest: Action[] = [
  {
    kind: "Return",
    effectTextPart: "Return 1 of your opponent's Digimon to the bottom of the deck.",
    target: { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 },
    to: "deckBottom",
  },
  {
    kind: "Delete",
    effectTextPart: "If this effect didn't return, delete all of their lowest DP Digimon.",
    condition: { kind: "ifThisEffectDidNotAct" },
    target: { filter: { controller: "opponent", kind: ["Digimon"], superlative: "lowestDP" }, count: "all" },
  },
];

const dnaDigivolveRequirement: DnaDigivolveRequirement[] = (["Purple", "Yellow"] as const).flatMap((first) =>
  (["Red", "Blue"] as const).map((second) => ({
    cost: 0,
    materials: [
      { color: first, level: 6 },
      { color: second, level: 6 },
    ],
  })),
);

export const compiled: CompiledCard = {
  effects: [
    {
      trigger: "AllTurns",
      isFromTrash: true,
      actions: [
        {
          kind: "SubTrigger",
          event: "whenPlayed",
          sourceFilter: { controller: "opponent", kind: ["Digimon"] },
          actions: [digivolveFromTrash],
        },
        {
          kind: "SubTrigger",
          event: "whenOneOfYoursDigivolves",
          sourceFilter: { controller: "opponent", kind: ["Digimon"] },
          actions: [digivolveFromTrash],
        },
      ],
    },
    {
      trigger: "Static",
      actions: [],
      keywords: [
        { keyword: "Rush" },
        { keyword: "Progress" },
        { keyword: "Decode", raw: "＜Decode (Lv.6 or lower w/[TB] trait)＞" },
      ],
    },
    {
      trigger: "AllTurns",
      actions: [
        {
          kind: "Replacement",
          event: "wouldLeavePlay",
          leaveCause: "otherThanBattle",
          sourceFilter: { isSelfRef: true },
          actions: [
            {
              kind: "PlayWithoutCost",
              target: {
                filter: {
                  controller: "mine",
                  kind: ["Digimon"],
                  hostFilter: { isSelfRef: true },
                  levelComparison: { op: "lte", value: 6 },
                  nameOrTrait: [{ tokens: ["TB"], match: "trait" }],
                },
                count: 1,
              },
              from: ["digivolutionCards"],
              payCost: false,
              playedByDecode: true,
              optional: true,
            },
          ],
        },
      ],
    },
    { trigger: "OnPlay", actions: returnOrDeleteLowest },
    { trigger: "WhenDigivolving", actions: returnOrDeleteLowest },
    { trigger: "OnDeletion", actions: returnOrDeleteLowest },
  ],
  coverage: "full",
  residual: [],
  digivolutionRequirement: [{ level: 6, traits: ["Shambala"], cost: 4, isAlternate: true }],
  dnaDigivolveRequirement,
  assemblyRequirement: [{ reduceCost: 6, materials: [{ traits: ["TB"], count: 5, differentNames: true }] }],
};

registerIrCard("EX14-061", compiled);
