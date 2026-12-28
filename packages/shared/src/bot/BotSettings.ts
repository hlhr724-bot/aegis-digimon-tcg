import type { BotDifficulty } from "#shared/bot/BotDifficulty";
import type { BotStyle } from "#shared/bot/BotStyle";
import type { BotHandicap } from "#shared/bot/BotHandicap";

export type BotSettings = {
  botDifficulty: BotDifficulty;
  botStyle: BotStyle;
  handicap?: BotHandicap;
  openingHand?: readonly string[];
};
