export const WordChange = {
  KEPT: { name: "KEPT", value: "kept" },
  ADDED: { name: "ADDED", value: "added" },
  REMOVED: { name: "REMOVED", value: "removed" },
} as const;

export type WordChange = (typeof WordChange)[keyof typeof WordChange]["value"];
