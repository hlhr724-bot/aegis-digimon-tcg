import type { Condition } from "@aegis/shared/effects/ir/predicates/conditions";
import type { TranslationKey } from "@/i18n/translationTypes";

type ConditionPart = { value: string; labelKey: TranslationKey; condition: Condition; followsAction?: boolean };

export const conditionParts: readonly ConditionPart[] = [
  {
    value: "youHave",
    labelKey: "customCards.editor.part.youHave",
    condition: { kind: "youHave", filter: { controllerDefault: "mine", kind: ["Tamer"] } },
  },
  {
    value: "youHaveNone",
    labelKey: "customCards.editor.part.youHaveNone",
    condition: { kind: "youHaveNone", filter: { controllerDefault: "mine", kind: ["Digimon"] } },
  },
  {
    value: "opponentHas",
    labelKey: "customCards.editor.part.opponentHas",
    condition: { kind: "opponentHas", filter: { controllerDefault: "opponent", kind: ["Digimon"] } },
  },
  {
    value: "opponentHasNone",
    labelKey: "customCards.editor.part.opponentHasNone",
    condition: {
      kind: "opponentHasNone",
      filter: { digivolutionCards: "hasAny", controllerDefault: "opponent", kind: ["Digimon"] },
    },
  },
  {
    value: "handCount",
    labelKey: "customCards.editor.part.handCount",
    condition: { kind: "zoneCount", seat: "mine", zone: "hand", op: "lte", value: 7 },
  },
  {
    value: "securityCount",
    labelKey: "customCards.editor.part.securityCount",
    condition: { kind: "zoneCount", seat: "mine", zone: "security", op: "lte", value: 3 },
  },
  {
    value: "trashCount",
    labelKey: "customCards.editor.part.trashCount",
    condition: { kind: "zoneCount", seat: "mine", zone: "trash", op: "gte", value: 10 },
  },
  {
    value: "memoryAtMost",
    labelKey: "customCards.editor.part.memoryAtMost",
    condition: { kind: "memoryAtMost", value: 2, controller: "mine" },
  },
  {
    value: "memoryAtLeast",
    labelKey: "customCards.editor.part.memoryAtLeast",
    condition: { kind: "memoryAtLeast", value: 1, controller: "mine" },
  },
  {
    value: "selfTrait",
    labelKey: "customCards.editor.part.selfTrait",
    condition: { kind: "selfHasTrait", filter: { nameOrTrait: [{ tokens: ["Xros Heart"], match: "trait" }] } },
  },
  {
    value: "selfName",
    labelKey: "customCards.editor.part.selfName",
    condition: { kind: "selfHasNameContaining", names: ["Omnimon"] },
  },
  {
    value: "selfDigivolutionCard",
    labelKey: "customCards.editor.part.selfDigivolutionCard",
    condition: {
      kind: "selfHasInDigivolutionCards",
      nameOrTrait: [{ tokens: ["Deckerdramon"], match: "nameExact" }],
    },
  },
  {
    value: "selfDigivolutionCount",
    labelKey: "customCards.editor.part.selfDigivolutionCount",
    condition: { kind: "selfDigivolutionCountAtLeast", value: 4 },
  },
  { value: "selfSuspended", labelKey: "customCards.editor.part.selfSuspended", condition: { kind: "selfIsSuspended" } },
  { value: "yourTurn", labelKey: "customCards.editor.part.yourTurn", condition: { kind: "isYourTurn" } },
  { value: "opponentTurn", labelKey: "customCards.editor.part.opponentTurn", condition: { kind: "isOpponentsTurn" } },
  {
    value: "dnaDigivolving",
    labelKey: "customCards.editor.part.dnaDigivolving",
    condition: { kind: "isDnaDigivolving" },
  },
  {
    value: "earlierAction",
    labelKey: "customCards.editor.part.earlierAction",
    condition: { kind: "ifThisEffectActed" },
    followsAction: true,
  },
];
