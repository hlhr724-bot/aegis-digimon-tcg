export const CustomCardsAudience = {
  OFF: { name: "OFF", value: "off" },
  STAFF: { name: "STAFF", value: "staff" },
  EVERYONE: { name: "EVERYONE", value: "everyone" },
} as const;

export type CustomCardsAudience = (typeof CustomCardsAudience)[keyof typeof CustomCardsAudience]["value"];
