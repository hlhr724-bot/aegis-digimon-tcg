export const CustomClauseMatch = {
  EXACT: { name: "EXACT", value: "exact", hasScript: true },
  ADAPTED: { name: "ADAPTED", value: "adapted", hasScript: true },
  COMBINED: { name: "COMBINED", value: "combined", hasScript: true },
  SIMILAR: { name: "SIMILAR", value: "similar", hasScript: false },
  NONE: { name: "NONE", value: "none", hasScript: false },
} as const;

export type CustomClauseMatch = (typeof CustomClauseMatch)[keyof typeof CustomClauseMatch]["value"];
