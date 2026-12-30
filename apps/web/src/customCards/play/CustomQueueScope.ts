export const CustomQueueScope = {
  ANY_SET: { name: "ANY_SET", value: "any_set" },
  SAME_BUILD: { name: "SAME_BUILD", value: "same_build" },
} as const;

export type CustomQueueScope = (typeof CustomQueueScope)[keyof typeof CustomQueueScope]["value"];
