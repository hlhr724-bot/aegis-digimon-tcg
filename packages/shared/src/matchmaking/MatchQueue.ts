export const MatchQueue = {
  CASUAL: { name: "CASUAL", value: "casual", splitsByMatchSettings: true, splitsByBestOf: true },
  UNLIMITED: { name: "UNLIMITED", value: "unlimited", splitsByMatchSettings: true, splitsByBestOf: true },
  BETA: { name: "BETA", value: "beta", splitsByMatchSettings: true, splitsByBestOf: true },
  MANUAL: { name: "MANUAL", value: "manual", splitsByMatchSettings: false, splitsByBestOf: false },
  RANKED: { name: "RANKED", value: "ranked", splitsByMatchSettings: false, splitsByBestOf: true },
} as const;

export type MatchQueue = (typeof MatchQueue)[keyof typeof MatchQueue]["value"];
