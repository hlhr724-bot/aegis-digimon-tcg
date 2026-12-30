export const CustomCardArtMode = {
  FRAMED: { name: "FRAMED", value: "framed" },
  FULL: { name: "FULL", value: "full" },
  NONE: { name: "NONE", value: "none" },
} as const;

export type CustomCardArtMode = (typeof CustomCardArtMode)[keyof typeof CustomCardArtMode]["value"];
