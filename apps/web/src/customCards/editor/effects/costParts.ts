import type { Cost } from "@aegis/shared/effects/ir/predicates/costs";
import type { TranslationKey } from "@/i18n/translationTypes";

type CostPart = { value: string; labelKey: TranslationKey; cost: Cost };

export const costParts: readonly CostPart[] = [
  {
    value: "trashHand",
    labelKey: "customCards.editor.part.costTrashHand",
    cost: { kind: "trash", target: { filter: { zone: "hand", controller: "mine" }, count: 1 } },
  },
  {
    value: "suspendThis",
    labelKey: "customCards.editor.part.costSuspendThis",
    cost: { kind: "suspend", target: { filter: { isSelfRef: true }, count: 1, isSelf: true } },
  },
  {
    value: "suspendDigimon",
    labelKey: "customCards.editor.part.costSuspendDigimon",
    cost: { kind: "suspend", target: { filter: { controller: "mine", kind: ["Digimon"] }, count: 1 } },
  },
  {
    value: "deleteDigimon",
    labelKey: "customCards.editor.part.costDeleteDigimon",
    cost: {
      kind: "deleteOwn",
      target: { filter: { controller: "mine", excludeSelf: true, kind: ["Digimon"] }, count: 1 },
    },
  },
  {
    value: "deleteThis",
    labelKey: "customCards.editor.part.costDeleteThis",
    cost: { kind: "deleteOwn", target: { filter: { isSelfRef: true }, count: 1, isSelf: true } },
  },
  {
    value: "returnThis",
    labelKey: "customCards.editor.part.costReturnThis",
    cost: { kind: "return", to: "deckBottom", target: { filter: { isSelfRef: true }, count: 1, isSelf: true } },
  },
  {
    value: "trashSecurity",
    labelKey: "customCards.editor.part.costTrashSecurity",
    cost: { kind: "trashSecurityTop", controller: "mine" },
  },
  {
    value: "payMemory",
    labelKey: "customCards.editor.part.costPayMemory",
    cost: { kind: "payMemory", memory: 1 },
  },
];
