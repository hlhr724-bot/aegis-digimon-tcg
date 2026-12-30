import type { CustomSetCard, OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";

export type CustomSetDraft = Pick<OwnCustomSet, "setId" | "setCode" | "name" | "colors" | "iconImageHash"> & {
  cards: readonly Pick<CustomSetCard, "cardNumber" | "facts" | "faceImageHash" | "script" | "scriptProblems">[];
};
