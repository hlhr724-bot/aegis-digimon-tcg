export const CardListFilter = {
  ALL: { name: "ALL", value: "all" },
  SCRIPTED: { name: "SCRIPTED", value: "scripted" },
  MANUAL: { name: "MANUAL", value: "manual" },
  NEEDS_WORK: { name: "NEEDS_WORK", value: "needs_work" },
} as const;

export type CardListFilter = (typeof CardListFilter)[keyof typeof CardListFilter]["value"];
