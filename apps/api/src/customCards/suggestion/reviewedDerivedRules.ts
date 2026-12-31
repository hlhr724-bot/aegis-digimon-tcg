import type { DerivedRules } from "#api/customCards/suggestion/DerivedRules";

type ReviewedDerivedRules = DerivedRules & { start: string };

const level = "/levelComparison/value";

export const reviewedDerivedRules: Readonly<Record<string, readonly ReviewedDerivedRules[]>> = {
  "BT9-080": [
    { start: "[On Play] Play 1 purple", rules: [{ field: "/condition/value", value: 2, plus: [2], offset: 1 }] },
  ],
  "BT10-099": [
    {
      start: "[Main] Until the end of your opponent's turn",
      unwritten: [3],
      rules: [{ field: "/countModifier/amount", value: 2, plus: [3], minus: [0] }],
    },
  ],
  "BT10-108": [
    {
      start: "[Main] Delete 1",
      unwritten: [3],
      rules: [
        { field: level, value: 7, plus: [1, 3] },
        { field: "/condition/value", value: 9, plus: [2], offset: -1 },
      ],
    },
  ],
  "BT12-097": [
    {
      start: "[Start of Your Main Phase] If there are 2",
      unwritten: [0],
      rules: [{ field: "/condition/value", value: 3, plus: [0], offset: 1 }],
    },
  ],
  "BT13-035": [
    { start: "[On Deletion] If it's your turn", unwritten: [5], rules: [{ field: level, value: 5, plus: [1, 5] }] },
  ],
  "BT14-079": [
    {
      start: "[When Digivolving] You may play 1 level 3",
      unwritten: [5],
      rules: [{ field: level, value: 4, plus: [1, 5] }],
    },
  ],
  "BT15-096": [createRevealRules("[Main] Reveal the top 5"), createRevealRules("[Security] Reveal the top 5")],
  "BT19-055": [createRevealRules("[On Deletion] Reveal the top 3")],
  "BT21-078": [
    {
      start: "[On Play] [When Digivolving] Delete 1",
      unwritten: [3],
      rules: [{ field: level, value: 5, plus: [1, 3] }],
    },
  ],
  "BT24-066": [createRevealRules("[On Play] Reveal the top 3")],
  "BT25-084": [
    {
      start: "[Digivolve] [Titamon] w/o 3 colors",
      unwritten: [1],
      rules: [{ field: "/baseColorCountMax", value: 2, plus: [1], offset: -1 }],
    },
  ],
  "EX2-018": [
    {
      start: "[On Play] For each of your opponent's Digimon",
      unwritten: [1],
      rules: [{ field: "/maxSecurity", value: 5, plus: [1], offset: -1 }],
    },
  ],
  "EX3-064": [{ start: "[On Play] Delete 1", unwritten: [3], rules: [{ field: level, value: 6, plus: [1, 3] }] }],
  "EX5-058": [
    {
      start: "[On Play] [When Digivolving] If there are 4",
      unwritten: [3],
      rules: [{ slot: 3, plus: [0], offset: -1 }],
    },
  ],
  "EX10-049": [
    {
      start: "[When Digivolving] [On Deletion] If your opponent has 10",
      unwritten: [5],
      rules: [{ field: level, value: 5, plus: [3, 5] }],
    },
  ],
  "EX13-026": [createRevealRules("[When Moving] [On Play] Reveal the top 3")],
  "EX13-027": [createRevealRules("[When Moving] [On Play] Reveal the top 3")],
  "EX13-036": [
    {
      start: "[Security] [On Play] 1 of your opponent's Digimon",
      rules: [{ field: "/condition/value", value: 7, plus: [2], offset: 1 }],
    },
  ],
  "EX14-009": [createRevealRules("[When Moving] [On Play] Reveal the top 3")],
  "P-088": [
    {
      start: "[When Attacking] Delete 1",
      unwritten: [3],
      rules: [{ field: "/countModifier/amount", value: 1, plus: [3], minus: [0] }],
    },
  ],
};

function createRevealRules(start: string): ReviewedDerivedRules {
  return { start, rules: [{ field: "/requiresMinRevealed", value: 2, plus: [1], offset: 1 }] };
}
