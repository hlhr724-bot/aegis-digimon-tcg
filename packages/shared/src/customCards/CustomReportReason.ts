export const CustomReportReason = {
  SEXUAL: { name: "SEXUAL", value: "sexual" },
  VIOLENCE: { name: "VIOLENCE", value: "violence" },
  HATE: { name: "HATE", value: "hate" },
  STOLEN: { name: "STOLEN", value: "stolen" },
  SCRIPT_MISMATCH: { name: "SCRIPT_MISMATCH", value: "script_mismatch" },
  OTHER: { name: "OTHER", value: "other" },
} as const;

export type CustomReportReason = (typeof CustomReportReason)[keyof typeof CustomReportReason]["value"];
