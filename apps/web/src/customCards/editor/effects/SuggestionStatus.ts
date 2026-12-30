export const SuggestionStatus = {
  IDLE: { name: "IDLE", value: "idle" },
  LOADING: { name: "LOADING", value: "loading" },
  LIMITED: { name: "LIMITED", value: "limited" },
  FAILED: { name: "FAILED", value: "failed" },
  READY: { name: "READY", value: "ready" },
} as const;

export type SuggestionStatus = (typeof SuggestionStatus)[keyof typeof SuggestionStatus]["value"];
