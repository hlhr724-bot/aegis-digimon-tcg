export const PublishStep = {
  CHECK: { name: "CHECK", value: "check" },
  NOTES: { name: "NOTES", value: "notes" },
  DONE: { name: "DONE", value: "done" },
} as const;

export type PublishStep = (typeof PublishStep)[keyof typeof PublishStep]["value"];
