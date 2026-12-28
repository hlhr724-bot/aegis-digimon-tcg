export const ScriptStatus = {
  NO_TEXT: { name: "NO_TEXT", value: "noText", isAutomatic: true },
  AUTOMATIC: { name: "AUTOMATIC", value: "automatic", isAutomatic: true },
  UNCONFIRMED: { name: "UNCONFIRMED", value: "unconfirmed", isAutomatic: false },
  INVALID: { name: "INVALID", value: "invalid", isAutomatic: false },
  MANUAL: { name: "MANUAL", value: "manual", isAutomatic: false },
} as const;

export type ScriptStatus = (typeof ScriptStatus)[keyof typeof ScriptStatus]["value"];
