export const InstallAvailability = {
  NONE: { name: "NONE", value: "none" },
  PROMPT: { name: "PROMPT", value: "prompt" },
  IOS_STEPS: { name: "IOS_STEPS", value: "iosSteps" },
} as const;

export type InstallAvailability = (typeof InstallAvailability)[keyof typeof InstallAvailability]["value"];
