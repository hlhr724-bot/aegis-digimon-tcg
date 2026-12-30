export const BotOpponent = {
  OFFICIAL: { name: "OFFICIAL", value: "official", labelKey: "customCards.bot.officialDeck" },
  MIRROR: { name: "MIRROR", value: "mirror", labelKey: "customCards.bot.mirror" },
} as const;

export type BotOpponent = (typeof BotOpponent)[keyof typeof BotOpponent]["value"];
