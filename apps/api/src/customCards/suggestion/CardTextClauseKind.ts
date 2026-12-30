export const CardTextClauseKind = {
  TIMED: { name: "TIMED", value: "timed" },
  UNTIMED: { name: "UNTIMED", value: "untimed" },
  KEYWORD: { name: "KEYWORD", value: "keyword" },
  DIGIVOLUTION: { name: "DIGIVOLUTION", value: "digivolution" },
  UNSUPPORTED: { name: "UNSUPPORTED", value: "unsupported" },
} as const;

export type CardTextClauseKind = (typeof CardTextClauseKind)[keyof typeof CardTextClauseKind]["value"];
