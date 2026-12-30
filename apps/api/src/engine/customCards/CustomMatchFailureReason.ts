export const CustomMatchFailureReason = {
  STEP_BUDGET: { name: "STEP_BUDGET", value: "step_budget" },
  RECURSION_DEPTH: { name: "RECURSION_DEPTH", value: "recursion_depth" },
  UNEXPECTED_ERROR: { name: "UNEXPECTED_ERROR", value: "unexpected_error" },
} as const;

export type CustomMatchFailureReason =
  (typeof CustomMatchFailureReason)[keyof typeof CustomMatchFailureReason]["value"];
