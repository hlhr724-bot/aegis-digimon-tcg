export const CustomSetModerationState = {
  OK: { name: "OK", value: "ok" },
  BLOCKED: { name: "BLOCKED", value: "blocked" },
} as const;

export type CustomSetModerationState =
  (typeof CustomSetModerationState)[keyof typeof CustomSetModerationState]["value"];
