export const ScriptOrigin = {
  SAVED: { name: "SAVED", value: "saved" },
  SUGGESTION: { name: "SUGGESTION", value: "suggestion" },
  AUTHOR: { name: "AUTHOR", value: "author" },
} as const;

export type ScriptOrigin = (typeof ScriptOrigin)[keyof typeof ScriptOrigin]["value"];
