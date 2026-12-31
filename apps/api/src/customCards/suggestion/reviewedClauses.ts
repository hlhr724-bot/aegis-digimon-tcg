import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import type { DigivolveAction, TrashDigivolutionAction } from "@aegis/shared/effects/ir/actions/digivolve";
import type { Filter, Target } from "@aegis/shared/effects/ir/filters/filter";
import type { DigivolutionRequirement } from "@aegis/shared/effects/ir/requirements/digivolve";
import { CardColor } from "@aegis/shared/schema/enums";

export type ReviewedClause = { start: string } & (
  | { effects: readonly number[]; without?: readonly string[] }
  | { piece: ScriptPiece }
);

const activateSecurityWhenTrashed: ScriptPiece = {
  effects: [
    { trigger: "OnDiscardSecurity", actions: [{ kind: "ReactivateEffect", fromTrigger: "Security", count: 1 }] },
  ],
};
const huckmonOrKnight: Pick<Filter, "nameOrTrait"> = {
  nameOrTrait: [
    { tokens: ["Huckmon"], match: "name" },
    { tokens: ["Royal Knight"], match: "trait" },
  ],
};
const self = { filter: { isSelfRef: true }, count: 1, isSelf: true };
const takuya: Filter = { nameOrTrait: [{ tokens: ["Takuya Kanbara"], match: "nameExact" }] };
const redLevelThree = { level: 3, colors: [CardColor.Red] };
const trashCardPerBlueCard: TrashDigivolutionAction = {
  kind: "TrashDigivolution",
  scope: "acrossDigimon",
  target: { filter: { controller: "opponent", kind: ["Digimon", "Tamer"] }, count: "all" },
  amount: 1,
  optional: true,
  cost: {
    kind: "trash",
    target: { filter: { zone: "hand", controller: "mine", colors: ["Blue"] }, count: 2, upTo: true },
  },
  scaling: { per: 1, unit: "cards", usePaidCount: true },
};

export const reviewedClauses: Readonly<Record<string, readonly ReviewedClause[]>> = {
  "BD02-05": [{ start: "[All Turns] Other than against Security Digimon", effects: [1] }],
  "BT4-030": [{ start: "[Opponent's Turn] While this Digimon's digivolution cards include", effects: [1] }],
  "BT4-047": [{ start: "[When Digivolving] Trigger", effects: [0, 1] }],
  "BT5-014": [{ start: "Your [Shoutmon] can digivolve", piece: digivolveFrom({ namesExact: ["Shoutmon"], cost: 4 }) }],
  "BT5-085": [{ start: "[All Turns] The [When Digivolving] effects", effects: [2] }],
  "BT5-111": [
    { start: "Your Digimon with [Omnimon] in its name", piece: digivolveFrom({ names: ["Omnimon"], cost: 3 }) },
  ],
  "BT6-060": [
    {
      start: "[Your Turn] This Digimon can digivolve",
      piece: {
        effects: [],
        baseGrantedDigivolve: [
          { target: { traits: ["Three Musketeers"] }, cost: 6, ignoreRequirements: true, sourceZones: ["hand"] },
        ],
      },
    },
  ],
  "BT5-045": [
    {
      start: "[When Attacking] You may play a yellow level 3",
      piece: {
        effects: [
          {
            trigger: "WhenAttacking",
            actions: [
              {
                kind: "PlayWithoutCost",
                target: {
                  filter: {
                    controller: "mine",
                    kind: ["Digimon"],
                    or: [
                      { colors: ["Yellow"], levels: [3] },
                      { colors: ["Yellow"], nameOrTrait: [{ tokens: ["Warrior"], match: "trait" }] },
                    ],
                  },
                  count: 1,
                },
                from: ["hand"],
                payCost: false,
                optional: true,
              },
            ],
          },
        ],
      },
    },
  ],
  "BT11-038": [
    {
      start: "[On Deletion] If you have a purple Digimon",
      piece: {
        effects: [
          {
            trigger: "OnDeletion",
            actions: [
              {
                kind: "PlayWithoutCost",
                target: {
                  filter: { controller: "mine", nameOrTrait: [{ tokens: ["Devimon"], match: "nameExact" }] },
                  count: 1,
                },
                from: ["trash"],
                payCost: false,
                condition: {
                  kind: "youHave",
                  filter: {
                    zone: "battleArea",
                    controllerDefault: "mine",
                    or: [
                      { kind: ["Digimon"], colors: ["Purple"] },
                      { kind: ["Tamer"], colors: ["Purple"] },
                    ],
                  },
                },
                optional: true,
              },
            ],
          },
        ],
      },
    },
  ],
  "BT2-090": [
    {
      start: "[On Play] Return 1 purple Digimon card or",
      piece: {
        effects: [
          {
            trigger: "OnPlay",
            actions: [
              {
                kind: "Return",
                target: {
                  filter: {
                    zone: "trash",
                    controller: "mine",
                    or: [
                      { kind: ["Digimon"], colors: ["Purple"] },
                      { kind: ["Option"], colors: ["Purple"] },
                    ],
                  },
                  count: 1,
                },
                to: "hand",
              },
            ],
          },
        ],
      },
    },
  ],
  "EX3-023": [
    {
      start: "[When Digivolving] You may play 1 blue level 3",
      piece: {
        effects: [
          {
            trigger: "WhenDigivolving",
            actions: [
              {
                kind: "PlayWithoutCost",
                target: {
                  filter: {
                    controller: "mine",
                    kind: ["Digimon"],
                    or: [
                      { colors: ["Blue"], levels: [3] },
                      {
                        levelComparison: { op: "lte", value: 4 },
                        nameOrTrait: [{ tokens: ["Aqua", "Sea Animal"], match: "traitContains" }],
                      },
                    ],
                    hostFilter: { controllerDefault: "mine", kind: ["Digimon"], colors: ["Blue"] },
                  },
                  count: 1,
                },
                from: ["digivolutionCards"],
                payCost: false,
                optional: true,
              },
              {
                kind: "PlaceUnder",
                target: {
                  filter: { zone: "hand", controller: "mine", kind: ["Digimon"], colors: ["Blue"] },
                  count: 1,
                  from: ["hand"],
                },
                underFilter: { isSelfRef: true },
                position: "bottom",
                optional: true,
              },
            ],
          },
        ],
      },
    },
  ],
  "EX3-026": [
    {
      start: "[When Digivolving] You may play 1 blue level 3",
      piece: {
        effects: [
          {
            trigger: "WhenDigivolving",
            actions: [
              {
                kind: "PlayWithoutCost",
                target: {
                  filter: {
                    controller: "mine",
                    kind: ["Digimon"],
                    or: [
                      { colors: ["Blue"], levels: [3] },
                      {
                        nameOrTrait: [
                          { tokens: ["Seadramon"], match: "name" },
                          { tokens: ["Aqua", "Sea Animal"], match: "traitContains" },
                        ],
                      },
                    ],
                    hostFilter: { controllerDefault: "mine", kind: ["Digimon"], colors: ["Blue"] },
                  },
                  count: 1,
                },
                from: ["digivolutionCards"],
                payCost: false,
                optional: true,
              },
            ],
          },
        ],
      },
    },
  ],
  "BT6-087": [
    {
      start: "[Main][Once Per Turn] Digivolve your [Agumon]",
      piece: {
        effects: [
          {
            trigger: "Main",
            frequency: "OncePerTurn",
            actions: [
              {
                kind: "Digivolve",
                target: {
                  filter: {
                    controller: "mine",
                    kind: ["Digimon"],
                    nameOrTrait: [{ tokens: ["Agumon"], match: "nameExact" }],
                  },
                  count: 1,
                  bindAs: "digivolved",
                },
                into: {
                  controllerDefault: "mine",
                  kind: ["Digimon"],
                  nameOrTrait: [{ tokens: ["Agumon - Bond of Bravery"], match: "nameExact" }],
                },
                payCost: true,
                from: ["hand"],
                ignoreLevelRequirement: true,
              },
              {
                kind: "SecurityManipulation",
                op: "trashTop",
                controller: "mine",
                amount: 2,
                condition: { kind: "ifThisEffectDigivolved" },
              },
              {
                kind: "SubTrigger",
                event: "endOfTurn",
                once: true,
                playerScoped: true,
                duration: "untilYourTurnEnd",
                condition: { kind: "securityAtLeast", value: 1 },
                actions: [{ kind: "Delete", target: { filter: {}, count: 1, fromSelectionRef: "digivolved" } }],
              },
            ],
          },
        ],
      },
    },
  ],
  "BT7-046": [
    {
      start: "You may digivolve this card from your hand onto one of your green Tamers",
      piece: digivolveOntoTamer({ tamer: { colors: ["Green"] }, asLevel: 3 }),
    },
  ],
  "BT7-111": [
    {
      start: "Your [Lucemon] can digivolve",
      piece: {
        effects: [
          {
            trigger: "Static",
            actions: [
              {
                kind: "Replacement",
                event: "wouldBePlayed",
                mode: "reduceCost",
                amount: 3,
                sourceFilter: { isSelfRef: true },
                scaling: { per: 10, filter: { zone: "trash", controller: "mine" }, unit: "trash" },
              },
            ],
          },
        ],
        digivolutionRequirement: [
          { namesExact: ["Lucemon"], cost: 7, isAlternate: true, sourceZones: ["hand"], battleAreaOnly: true },
        ],
      },
    },
  ],
  "BT7-112": [
    {
      start: "You may digivolve this card from your hand onto one of your Tamers",
      piece: digivolveOntoTamer({
        tamer: {},
        asLevel: 6,
        placementCost: { count: 10, from: ["hand", "trash"], kinds: ["Tamer"], traits: ["Hybrid"] },
      }),
    },
  ],
  "BT10-086": [
    {
      start: "When a Digimon with [X Antibody]",
      piece: {
        effects: [
          {
            trigger: "Static",
            actions: [
              {
                kind: "Replacement",
                event: "wouldDigivolve",
                into: { isSelfRef: true },
                condition: {
                  kind: "selfDigivolutionStackMatchesFilter",
                  filter: { nameOrTrait: [{ tokens: ["X Antibody"], match: "nameExact" }] },
                },
                actions: [{ kind: "Replacement", event: "wouldDigivolve", mode: "reduceCost", amount: 2 }],
              },
            ],
          },
        ],
      },
    },
  ],
  "BT12-012": [
    {
      start: "You may digivolve this card from your hand onto one of your [Takuya Kanbara]",
      piece: digivolveOntoTamer({ tamer: takuya, asLevel: 3, virtualBase: redLevelThree }),
    },
  ],
  "BT12-013": [
    {
      start: "You may digivolve this card from your hand onto one of your [Takuya Kanbara]",
      piece: digivolveOntoTamer({
        tamer: takuya,
        asLevel: 3,
        virtualBase: redLevelThree,
        costOverride: 2,
      }),
    },
  ],
  "BT10-056": [
    {
      start: "[Opponent's Turn] All of your other Digimon with [Vegetation]",
      piece: {
        effects: [
          {
            trigger: "OpponentsTurn",
            actions: [
              {
                kind: "SubTrigger",
                event: "onDeletionOf",
                sourceFilter: {
                  controller: "mine",
                  kind: ["Digimon"],
                  excludeSelf: true,
                  nameOrTrait: [{ tokens: ["Vegetation", "Fairy"], match: "traitContains" }],
                },
                actions: [
                  { kind: "GainMemory", amount: 2 },
                  {
                    kind: "Return",
                    target: {
                      filter: { controller: "mine", zone: "trash", kind: ["Digimon"], dp: { op: "lte", value: 3000 } },
                      count: 1,
                    },
                    from: ["trash"],
                    to: "hand",
                  },
                ],
              },
            ],
          },
        ],
      },
    },
  ],
  "BT12-088": [{ start: "[Your Turn] This Digimon gets +2000 DP.", effects: [1, 2] }],
  "BT12-112": [
    {
      start: "DigiXros -1:",
      piece: {
        effects: [createShoutmonPlacement()],
        digiXrosRequirement: [
          {
            materials: [{ traits: ["Xros Heart", "Blue Flare"], differentCardNumbers: true }],
            count: "∞",
            costReduction: 1,
          },
        ],
      },
    },
  ],
  "BT14-101": [
    {
      start: "While you have a Tamer with [Tai Kamiya]",
      piece: digivolveFrom({
        namesExact: ["Agumon"],
        cost: 4,
        opponentDigimonDpMin: 10000,
        controllerControls: { kind: ["Tamer"], names: ["Tai Kamiya"], min: 1 },
      }),
    },
  ],
  "BT14-054": [{ start: "[When Digivolving] By unsuspending this Digimon", effects: [0], without: ["Piercing"] }],
  "BT15-057": [
    {
      start: "[All Turns] While [Numemon]/[X Antibody] is in this Digimon's digivolution cards",
      piece: {
        effects: [
          {
            trigger: "OnDeletion",
            actions: [
              {
                kind: "PlayWithoutCost",
                target: {
                  filter: {
                    controller: "mine",
                    kind: ["Digimon"],
                    nameOrTrait: [{ tokens: ["Numemon"], match: "name" }],
                  },
                  count: 1,
                },
                from: ["trash"],
                payCost: false,
                condition: {
                  kind: "selfDigivolutionStackHasTrait",
                  filter: { nameOrTrait: [{ tokens: ["Numemon", "X Antibody"], match: "nameExact" }] },
                },
                optional: true,
              },
            ],
          },
        ],
      },
    },
  ],
  "BT15-088": [{ start: "You may play 1 [Biyomon]", effects: [1] }],
  "BT15-092": [{ start: "When an effect trashes this card", piece: activateSecurityWhenTrashed }],
  "BT15-101": [
    {
      start: "While you have a Tamer with [Matt Ishida]",
      piece: digivolveFrom({
        namesExact: ["Gabumon"],
        cost: 4,
        opponentDigimonDpMin: 10000,
        controllerControls: { kind: ["Tamer"], names: ["Matt Ishida"], min: 1 },
      }),
    },
  ],
  "BT16-033": [{ start: "[Your Turn] When this Digimon checks", effects: [1] }],
  "BT16-073": [{ start: "[On Play] ＜Draw 2＞", effects: [0], without: ["Retaliation"] }],
  "BT16-102": [{ start: "[All Turns] [Once Per Turn] When a card is removed", effects: [2], without: ["GrantStatic"] }],
  "BT17-102": [
    {
      start: "[All Turns] This Digimon has all the names of level 3",
      piece: { effects: [{ trigger: "AllTurns", actions: [{ kind: "DynamicDigivolutionNames", levelMax: 3 }] }] },
    },
  ],
  "BT18-098": [{ start: "When this card is trashed from the security stack", piece: activateSecurityWhenTrashed }],
  "BT20-099": [{ start: "[End of Opponent's Turn] If this Digimon has [Chaosmon]", effects: [3] }],
  "BT22-015": [{ start: "[When Digivolving] For every 2 same-level cards", effects: [7] }],
  "BT23-013": [
    {
      start: "[Digivolve] While opponent has a 10000 DP",
      piece: {
        effects: [],
        digivolutionRequirement: [{ namesExact: ["Huckmon"], cost: 5, isAlternate: true, opponentDigimonDpMin: 10000 }],
      },
    },
  ],
  "BT23-026": [
    {
      start: "[Your Turn] While you have [Makiko Date]",
      piece: {
        effects: [],
        baseGrantedDigivolve: [
          {
            target: { namesExact: ["Antylamon"] },
            cost: 3,
            ignoreRequirements: true,
            sourceZones: ["hand"],
            condition: { kind: "tamerHasExactName", name: "Makiko Date" },
          },
        ],
      },
    },
  ],
  "BT23-101": [
    {
      start: "[Digivolve] While you have 4 or more [Hudie] trait Tamers",
      piece: {
        effects: [],
        digivolutionRequirement: [
          {
            namesExact: ["Erika Mishima"],
            cost: 3,
            isAlternate: true,
            controllerControls: { kind: ["Tamer"], traits: ["Hudie"], min: 4 },
          },
        ],
      },
    },
  ],
  "BT24-101": [
    {
      start: "[Digivolve] Lv.5 w/[Aegiochusmon] in name",
      piece: {
        effects: [
          {
            trigger: "Static",
            actions: [
              {
                kind: "CostModifier",
                costType: "digivolve",
                mode: "set",
                amount: 0,
                target: self,
                sourceFilter: {
                  controller: "mine",
                  kind: ["Digimon"],
                  levels: [5],
                  nameOrTrait: [{ tokens: ["Aegiochusmon"], match: "name" }],
                },
                duration: "permanent",
                scaling: { per: 1, filter: { controller: "mine" }, unit: "security" },
                residentZones: ["hand", "trash"],
              },
            ],
          },
        ],
        digivolutionRequirement: [{ level: 5, names: ["Aegiochusmon"], cost: 1, isAlternate: true }],
      },
    },
    { start: "[On Play] [When Digivolving] Trash your top security card", effects: [1, 2] },
    { start: "[All Turns] [Once Per Turn] When your security stack", effects: [3] },
    { start: "[All Turns] [Once Per Turn] When any of your [TS]", effects: [4] },
  ],
  "BT25-101": [{ start: "[All Turns] When this [Vulcanusmon]", effects: [2] }],
  "BT26-033": [
    { start: "[All Turns] When any of your [TS]", effects: [1] },
    { start: "For each of your security cards", effects: [2] },
  ],
  "BT26-060": [{ start: "＜Succession", effects: [2] }],
  "BT26-079": [
    {
      start: "[Trash] [Main] If your hand has 5 or fewer cards",
      piece: {
        effects: [
          {
            trigger: "Main",
            isFromTrash: true,
            actions: [
              {
                kind: "PlayWithoutCost",
                target: self,
                from: ["trash"],
                payCost: true,
                reduceCostBy: 4,
                condition: { kind: "handAtMost", value: 5 },
              },
            ],
          },
        ],
      },
    },
  ],
  "BT27-040": [{ start: "＜Overclock", effects: [1] }],
  "BT27-069": [{ start: "＜Overclock", effects: [1] }],
  "EX2-022": [
    {
      start: "If you have [Shu-Chong Wong] in play",
      piece: digivolveFrom({
        namesExact: ["Lopmon"],
        cost: 3,
        controllerControls: { kind: ["Tamer"], namesExact: ["Shu-Chong Wong"], min: 1 },
      }),
    },
  ],
  "EX2-043": [
    {
      start: "[When Digivolving] All players trash cards in their hand until they have 5",
      piece: {
        effects: [
          {
            trigger: "WhenDigivolving",
            actions: [
              { kind: "Trash", target: { ...handOf("mine"), untilHandSize: 5 } },
              { kind: "Trash", target: { ...handOf("opponent"), untilHandSize: 5 }, chooser: "opponent" },
            ],
          },
        ],
      },
    },
  ],
  "EX2-055": [{ start: "When you would play this Digimon", effects: [0] }],
  "EX3-014": [
    {
      start: "[DigiXros -2] 5 Digimon cards w/different names",
      piece: {
        effects: [],
        digiXrosRequirement: [
          {
            materials: [{ traitContains: ["Dragon", "saur", "Ceratopsian"], differentNames: true }],
            count: 2,
            maxMaterials: 5,
          },
        ],
      },
    },
  ],
  "EX5-059": [{ start: "[When Digivolving]", effects: [1], without: ["ActivateForeignEffect"] }],
  "EX5-061": [{ start: "[When Digivolving]", effects: [1], without: ["ActivateForeignEffect"] }],
  "EX6-001": [{ start: "[Your Turn] [Once Per Turn] When an effect places a card", effects: [0] }],
  "EX7-066": [{ start: "When an effect trashes this digivolution card", effects: [0] }],
  "EX7-070": [{ start: "When an effect trashes this digivolution card", effects: [0] }],
  "EX7-071": [{ start: "When an effect trashes this card from your Digimon's digivolution cards", effects: [0] }],
  "EX8-062": [
    {
      start: "[On Play] [When Digivolving] Activate the effect below 4 times",
      piece: {
        effects: (["OnPlay", "WhenDigivolving"] as const).map((trigger) => ({
          trigger,
          actions: [
            {
              kind: "RepeatPerCount",
              times: 4,
              action: {
                kind: "ModifyDP",
                target: { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 },
                amount: -2000,
                duration: "forTheTurn",
              },
            },
          ],
        })),
      },
    },
  ],
  "EX9-057": [
    { start: "[Breeding] [Opponent's Turn] When one of your opponent's Digimon attacks", effects: [0] },
    { start: "[When Moving] [When Digivolving] [When Attacking] By placing 3", effects: [6, 7, 8] },
  ],
  "EX12-019": [{ start: "[All Turns] [Once Per Turn] When attack targets change", effects: [6] }],
  "EX13-036": [{ start: "[When Digivolving] By trashing the top security card", effects: [2] }],
  "EX14-025": [
    {
      start: "＜Assembly -6＞",
      piece: {
        effects: [],
        assemblyRequirement: [
          {
            reduceCost: 6,
            materials: [
              {
                nameOrTrait: [
                  { tokens: ["Gokuumon"], match: "text" },
                  { tokens: ["SW"], match: "trait" },
                ],
                count: 5,
                differentNames: true,
              },
            ],
          },
        ],
      },
    },
  ],
  "EX14-063": [
    {
      start: "[All Turns] This Digimon can digivolve into a level 3 or higher",
      piece: {
        effects: [],
        baseGrantedDigivolve: [
          {
            target: { traits: ["TERMINAL"], levelMin: 3 },
            cost: "ignoreLevel",
            ignoreRequirements: false,
            allTurns: true,
          },
        ],
      },
    },
  ],
  "LM-066": [{ start: "When this card would be used, by suspending 2 Digimon", effects: [3] }],
  "LM-068": [{ start: "[Trash] [Your Turn] When one of your [Evil]", effects: [4] }],
  "P-146": [{ start: "[Security] 1 of your opponent's Digimon gains", effects: [1] }],
  "P-180": [{ start: "When effects trash this card from digivolution cards", effects: [0] }],
  "P-187": [{ start: "[When Digivolving] ＜Recovery +1 (Deck)＞", effects: [0, 1] }],
  "RB1-009": [
    {
      start: "Digivolve: 3 from Lv.4 w/[Gammamon] in name",
      piece: {
        effects: [],
        digivolutionRequirement: [
          { level: 4, names: ["Gammamon"], cost: 3, isAlternate: true },
          {
            namesExact: ["Gammamon"],
            cost: 3,
            isAlternate: true,
            minNameStackCount: 1,
            minNameStackNames: ["Gammamon"],
            minNameStackMatch: "contains",
            battleAreaOnly: true,
          },
        ],
      },
    },
  ],
  "RB1-014": [
    {
      start: "[When Digivolving] You may trash up to 2 blue cards in your hand",
      piece: {
        effects: [
          {
            trigger: "WhenDigivolving",
            actions: [
              { ...trashCardPerBlueCard, upTo: true },
              {
                kind: "Restrict",
                target: {
                  filter: { controller: "opponent", kind: ["Digimon", "Tamer"], digivolutionCards: "none" },
                  count: 1,
                },
                restriction: "suspend",
                duration: "untilOpponentTurnEnd",
              },
            ],
          },
        ],
      },
    },
  ],
  "RB1-016": [
    {
      start: "[When Digivolving][When Attacking] You may trash up to 2 blue cards in your hand",
      piece: {
        effects: (["WhenDigivolving", "WhenAttacking"] as const).map((trigger) => ({
          trigger,
          actions: [
            trashCardPerBlueCard,
            {
              kind: "Return",
              target: { filter: { digivolutionCards: "none", controller: "opponent", kind: ["Digimon"] }, count: 1 },
              to: "deckBottom",
              optional: true,
            },
          ],
        })),
      },
    },
  ],
  "ST9-11": [
    {
      start: "[Your Turn] This Digimon gets +1000 DP for each of its colors",
      piece: {
        effects: [
          {
            trigger: "YourTurn",
            actions: [
              {
                kind: "ModifyDP",
                target: self,
                amount: 1000,
                duration: "permanent",
                scaling: { per: 1, filter: { isSelfRef: true }, unit: "selfAndDigivolutionCardColors" },
              },
            ],
          },
        ],
      },
    },
  ],
  "ST12-12": [
    {
      start: "[All Turns] While you have a Digimon in play with [Huckmon]",
      piece: {
        effects: [
          {
            trigger: "AllTurns",
            actions: [
              {
                kind: "Aura",
                target: self,
                effect: { kind: "keyword", keyword: { keyword: "Decoy", raw: "＜Decoy (Red/Black)＞" } },
                while: {
                  kind: "youHave",
                  filter: { controllerDefault: "mine", kind: ["Digimon"], ...huckmonOrKnight },
                },
              },
            ],
          },
        ],
      },
    },
  ],
  "ST12-13": [
    {
      start: "[All Turns] All of your Digimon with [Huckmon]",
      piece: {
        effects: [
          {
            trigger: "AllTurns",
            actions: [
              {
                kind: "GainKeyword",
                target: {
                  filter: {
                    controller: "mine",
                    kind: ["Digimon"],
                    ...huckmonOrKnight,
                  },
                  count: "all",
                },
                keyword: { keyword: "Reboot", raw: "＜Reboot＞" },
                duration: "permanent",
              },
            ],
          },
          {
            trigger: "Rule",
            actions: [
              { kind: "GrantStatic", target: self, grant: "name", tokens: ["Sistermon Noir"] },
              { kind: "GrantStatic", target: self, grant: "trait", tokens: ["Virus"] },
            ],
          },
        ],
      },
    },
  ],
  "ST15-11": [{ start: "＜S Attack +1＞", effects: [1] }],
  "ST16-05": [{ start: "[Your Turn] When this Digimon attacks an opponent's Digimon", effects: [1] }],
  "ST19-10": [
    {
      start: "[DigiXros -2]Lv.4 w/[Tyrannomon]/[Raremon] in its name",
      piece: {
        effects: [],
        digiXrosRequirement: [
          {
            materials: [
              { nameOrTrait: [{ tokens: ["Tyrannomon", "Raremon"], match: "name" }], level: 4 },
              { traits: ["Puppet"], level: 4 },
            ],
            count: 2,
          },
        ],
      },
    },
  ],
  "ST20-10": [
    {
      start: "[Your Turn] While your opponent has a Digimon with 10000 DP or more",
      piece: {
        effects: [],
        baseGrantedDigivolve: [
          {
            target: { namesExact: ["WarGreymon"] },
            cost: 4,
            ignoreRequirements: true,
            sourceZones: ["hand"],
            condition: {
              kind: "anyOf",
              conditions: [
                { kind: "opponentHasDigimonDpAtLeast", dp: 10000 },
                { kind: "tamerColorCountAtLeast", count: 3 },
              ],
            },
          },
        ],
      },
    },
  ],
  "ST22-10": [{ start: "When effects trash this card from the security stack", piece: activateSecurityWhenTrashed }],
};

type Path = Omit<DigivolutionRequirement, "isAlternate">;

function digivolveFrom(path: Path): ScriptPiece {
  return {
    effects: [],
    digivolutionRequirement: [{ ...path, isAlternate: true, sourceZones: ["hand"], battleAreaOnly: true }],
  };
}

type OntoTamer = { tamer: Filter } & Pick<
  DigivolveAction,
  "asLevel" | "virtualBase" | "costOverride" | "placementCost"
>;

function digivolveOntoTamer({ tamer, ...route }: OntoTamer): ScriptPiece {
  const target = { filter: { controller: "mine" as const, kind: ["Tamer" as const], ...tamer }, count: 1 };
  return {
    effects: [{ trigger: "Static", actions: [{ kind: "Digivolve", target, from: ["hand"], payCost: true, ...route }] }],
  };
}

function handOf(controller: "mine" | "opponent"): Target {
  return { filter: { controller, zone: "hand" }, count: "all" };
}

function createShoutmonPlacement(): CardEffect {
  return {
    trigger: "Static",
    actions: [
      {
        kind: "Replacement",
        event: "wouldBePlayed",
        mode: "reduceCost",
        amount: 1,
        amountFromPaidCost: true,
        sourceFilter: { isSelfRef: true },
        cost: {
          kind: "place",
          target: {
            filter: {
              controller: "mine",
              zone: "battleArea",
              nameOrTrait: [{ tokens: ["Shoutmon"], match: "nameExact" }],
            },
            count: 1,
          },
          host: "self",
        },
        additionalEffects: [{ kind: "AllowDigiXrosMaterialsFromTrash" }],
        optional: true,
        abortOnDecline: true,
      },
    ],
  };
}
