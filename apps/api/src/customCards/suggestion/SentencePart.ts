export const SentencePart = {
  ACTION: { name: "ACTION", value: "action" },
  CONTINUOUS_ACTION: { name: "CONTINUOUS_ACTION", value: "continuousAction" },
  PAID_CHOICE: { name: "PAID_CHOICE", value: "paidChoice" },
  TRIGGER: { name: "TRIGGER", value: "trigger" },
  CONDITION: { name: "CONDITION", value: "condition" },
  COST: { name: "COST", value: "cost" },
} as const;

export type SentencePart = (typeof SentencePart)[keyof typeof SentencePart]["value"];
