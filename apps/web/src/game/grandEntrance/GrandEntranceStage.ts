export const GrandEntranceStage = {
  ARRIVING: { name: "ARRIVING", value: "arriving" },
  LANDED: { name: "LANDED", value: "landed" },
  CALM: { name: "CALM", value: "calm" },
} as const;

export type GrandEntranceStage = (typeof GrandEntranceStage)[keyof typeof GrandEntranceStage]["value"];
