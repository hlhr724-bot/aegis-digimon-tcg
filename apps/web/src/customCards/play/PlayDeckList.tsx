import { useId } from "react";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { DeckReadiness } from "@/customCards/components/DeckReadiness";
import { getDeckModeProblem } from "@/customCards/play/getDeckModeProblem";
import type { PlayDeck } from "@/customCards/play/PlayDeck";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/play/customPlay.css";

type Props = {
  decks: readonly PlayDeck[];
  payload: CustomBuildPayload;
  selectedDeckId: string | undefined;
  onSelect: (deckId: string) => void;
  roomMode?: CustomPlayMode;
};

export function PlayDeckList({ decks, payload, selectedDeckId, onSelect, roomMode }: Props) {
  const { t } = useTranslation();
  const groupName = useId();
  return (
    <fieldset className="cc-play-decks">
      <legend>{t("customCards.play.chooseDeck")}</legend>
      {decks.map(({ deckId, name, isShowcase, deck }) => {
        const problem = roomMode && getDeckModeProblem({ deck, payload, mode: roomMode, t });
        return (
          <label key={deckId} className="cc-play-deck">
            <input
              type="radio"
              name={groupName}
              checked={deckId === selectedDeckId}
              disabled={Boolean(problem)}
              onChange={() => onSelect(deckId)}
            />
            <span>
              <strong>{name}</strong>
              <small>
                {isShowcase ? `${t("customCards.play.showcaseDeck")} · ` : null}
                {t("cardLab.deckCounts", { main: deck.mainDeck.length, eggs: deck.eggDeck.length })}
              </small>
              <DeckReadiness deck={deck} customBuild={payload} compact />
              {problem ? <small className="cc-play-deck__problem">{problem}</small> : null}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
