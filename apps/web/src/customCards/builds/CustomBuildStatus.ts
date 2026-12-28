export const CustomBuildStatus = {
  LOADING: { name: "LOADING", value: "loading" },
  READY: { name: "READY", value: "ready" },
  FAILED: { name: "FAILED", value: "failed" },
} as const;

export type CustomBuildStatus = (typeof CustomBuildStatus)[keyof typeof CustomBuildStatus]["value"];
