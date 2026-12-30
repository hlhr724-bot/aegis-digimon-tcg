import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import type { DnaDigivolveRequirement } from "@aegis/shared/effects/ir/requirements/fusion";
import { registerIrCard } from "#api/engine/effects/interpreter";

const gokuumonTextOrSw: NonNullable<Filter["nameOrTrait"]> = [
  { tokens: ["Gokuumon"], match: "text" },
  { tokens: ["SW"], match: "trait" },
];

const returnThenEnterSecurity: Action[] = [
  {
    kind: "Return",
    effectTextPart: "You may return 1 Digimon to the bottom of the deck.",
    target: { filter: { controller: "any", kind: ["Digimon"] }, count: 1 },
    to: "deckBottom",
    optional: true,
  },
  {
    kind: "SecurityManipulation",
    effectTextPart: "Then, you may place this Digimon face up as the bottom security card.",
    op: "addBottom",
    condition: { kind: "selfIsInBattleArea" },
    controller: "mine",
    source: { filter: { isSelfRef: true }, count: 1, isSelf: true },
    faceUp: true,
    optional: true,
  },
];

const dnaDigivolveRequirement: DnaDigivolveRequirement[] = (["Yellow", "Red"] as const).flatMap((first) =>
  (["Black", "Blue"] as const).map((second) => ({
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
      isSecurity: true,
      actions: [
        {
          kind: "SubTrigger",
          event: "whenLeavesPlay",
          leaveCause: "otherThanYourEffect",
          sourceFilter: { controller: "mine", kind: ["Digimon"], nameOrTrait: gokuumonTextOrSw },
          actions: [
            {
              kind: "PlayWithoutCost",
              cost: {
                kind: "trash",
                target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
                raw: "by trashing this card",
              },
              target: {
                filter: {
                  controller: "mine",
                  kind: ["Digimon"],
                  levelComparison: { op: "lte", value: 5 },
                  nameOrTrait: gokuumonTextOrSw,
                },
                count: 1,
              },
              from: ["hand"],
              payCost: false,
              optional: true,
              abortOnDecline: true,
            },
          ],
        },
      ],
    },
    {
      trigger: "Static",
      actions: [],
      keywords: [{ keyword: "Decode", raw: "＜Decode (Lv.6 or lower w/[Gokuumon] in text or w/[SW] trait)＞" }],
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
                  nameOrTrait: gokuumonTextOrSw,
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
    { trigger: "OnPlay", actions: returnThenEnterSecurity },
    { trigger: "WhenDigivolving", actions: returnThenEnterSecurity },
  ],
  coverage: "full",
  residual: [],
  digivolutionRequirement: [{ level: 6, traits: ["Shambala"], cost: 4, isAlternate: true }],
  dnaDigivolveRequirement,
  assemblyRequirement: [
    { reduceCost: 6, materials: [{ nameOrTrait: gokuumonTextOrSw, count: 5, differentNames: true }] },
  ],
};

registerIrCard("EX14-025", compiled);
