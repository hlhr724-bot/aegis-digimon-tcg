import { useId } from "react";
import { BotDifficulty } from "@aegis/shared/bot/BotDifficulty";
import { SegmentedControl } from "@/customCards/components/SegmentedControl";
import { BotOpponent } from "@/customCards/play/BotOpponent";
import type { PlayDeck } from "@/customCards/play/PlayDeck";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  showcaseDecks: readonly PlayDeck[];
  opponent: string;
  onOpponentChange: (opponent: string) => void;
  difficulty: BotDifficulty;
  onDifficultyChange: (difficulty: BotDifficulty) => void;
};

const OFFERED_DIFFICULTIES = Object.values(BotDifficulty).filter(({ order }) => order <= BotDifficulty.STANDARD.order);

export function BotPanel({ showcaseDecks, opponent, onOpponentChange, difficulty, onDifficultyChange }: Props) {
  const { t } = useTranslation();
  const opponentId = useId();
  return (
    <>
      <div className="aegis-field">
        <label className="aegis-field__label" htmlFor={opponentId}>
          {t("customCards.bot.deck")}
        </label>
        <select
          id={opponentId}
          className="aegis-field__control"
          value={opponent}
          onChange={(event) => onOpponentChange(event.target.value)}
        >
          {Object.values(BotOpponent).map(({ value, labelKey }) => (
            <option key={value} value={value}>
              {t(labelKey)}
            </option>
          ))}
          {showcaseDecks.map(({ deckId, name }) => (
            <option key={deckId} value={deckId}>
              {t("customCards.bot.showcaseNamed", { name })}
            </option>
          ))}
        </select>
      </div>
      <div className="aegis-field">
        <span className="aegis-field__label">{t("customCards.bot.strength")}</span>
        <SegmentedControl
          label={t("customCards.bot.strength")}
          options={OFFERED_DIFFICULTIES.map(({ value }) => ({ value, label: t(`bot.difficulty.${value}`) }))}
          value={difficulty}
          onChange={onDifficultyChange}
        />
      </div>
    </>
  );
}
