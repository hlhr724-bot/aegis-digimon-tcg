export const CheckState = {
  DONE: { name: "DONE", value: "done", labelKey: "customCards.editor.check.done" },
  TODO: { name: "TODO", value: "todo", labelKey: "customCards.editor.check.todo" },
  PROBLEM: { name: "PROBLEM", value: "problem", labelKey: "customCards.editor.check.problem" },
} as const;

export type CheckState = (typeof CheckState)[keyof typeof CheckState]["value"];
