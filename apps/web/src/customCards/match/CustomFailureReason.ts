export const CustomFailureReason = {
  STEP_BUDGET: {
    name: "STEP_BUDGET",
    value: "step_budget",
    messageKey: "customCards.failure.stepBudget",
  },
  RECURSION_DEPTH: {
    name: "RECURSION_DEPTH",
    value: "recursion_depth",
    messageKey: "customCards.failure.recursionDepth",
  },
  UNEXPECTED_ERROR: {
    name: "UNEXPECTED_ERROR",
    value: "unexpected_error",
    messageKey: "customCards.failure.unexpectedError",
  },
} as const;

export type CustomFailureReason = (typeof CustomFailureReason)[keyof typeof CustomFailureReason]["value"];
