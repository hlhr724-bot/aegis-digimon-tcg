export const PoolSource = {
  ALL: { name: "ALL", value: "all" },
  OFFICIAL: { name: "OFFICIAL", value: "official" },
  SET: { name: "SET", value: "set" },
} as const;

export type PoolSource = (typeof PoolSource)[keyof typeof PoolSource]["value"];
