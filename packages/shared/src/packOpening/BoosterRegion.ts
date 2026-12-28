export const BoosterRegion = {
  WORLD: { name: "WORLD", value: "English/world" },
  JAPAN: { name: "JAPAN", value: "Japan" },
  CHINA: { name: "CHINA", value: "China" },
} as const;

export type BoosterRegion = (typeof BoosterRegion)[keyof typeof BoosterRegion]["value"];
