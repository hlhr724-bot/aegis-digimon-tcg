export const CustomBuildRefusalReason = {
  FOREIGN_CARD: { name: "FOREIGN_CARD", value: "foreign_card" },
  DUPLICATE_CARD: { name: "DUPLICATE_CARD", value: "duplicate_card" },
  SCRIPT_MISMATCH: { name: "SCRIPT_MISMATCH", value: "script_mismatch" },
  INVALID_SCRIPT: { name: "INVALID_SCRIPT", value: "invalid_script" },
  INVALID_KEYWORD: { name: "INVALID_KEYWORD", value: "invalid_keyword" },
  REGISTRATION_FAILED: { name: "REGISTRATION_FAILED", value: "registration_failed" },
} as const;

export type CustomBuildRefusalReason =
  (typeof CustomBuildRefusalReason)[keyof typeof CustomBuildRefusalReason]["value"];
