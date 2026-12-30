export const CustomReportResolution = {
  DISMISS: { name: "DISMISS", value: "dismiss" },
  BLOCK: { name: "BLOCK", value: "block" },
} as const;

export type CustomReportResolution = (typeof CustomReportResolution)[keyof typeof CustomReportResolution]["value"];
