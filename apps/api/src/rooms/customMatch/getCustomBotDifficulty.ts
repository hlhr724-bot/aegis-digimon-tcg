import { BotDifficulty } from "@aegis/shared/bot/BotDifficulty";

const strongestDifficulty = BotDifficulty.STANDARD;

export function getCustomBotDifficulty(difficulty: BotDifficulty): BotDifficulty {
  const requested = Object.values(BotDifficulty).find(({ value }) => value === difficulty);
  return requested !== undefined && requested.order < strongestDifficulty.order
    ? difficulty
    : strongestDifficulty.value;
}
