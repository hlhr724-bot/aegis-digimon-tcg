export const TimingGroup = {
  TRIGGERED: { name: "TRIGGERED", value: "triggered" },
  CONTINUOUS: { name: "CONTINUOUS", value: "continuous" },
} as const;

export type TimingGroup = (typeof TimingGroup)[keyof typeof TimingGroup]["value"];
