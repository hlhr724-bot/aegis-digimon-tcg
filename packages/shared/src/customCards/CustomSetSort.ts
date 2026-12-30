export const CustomSetSort = {
  NEW: { name: "NEW", value: "new" },
  PLAYED: { name: "PLAYED", value: "played" },
} as const;

export type CustomSetSort = (typeof CustomSetSort)[keyof typeof CustomSetSort]["value"];
