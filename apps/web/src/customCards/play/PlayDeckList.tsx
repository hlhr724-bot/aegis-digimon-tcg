import { useId, useLayoutEffect, useRef } from "react";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { getCustomDeckStatus } from "@aegis/shared/customCards/getCustomDeckStatus";
import { isCustomCardId } from "@aegis/shared/customCards/isCustomCardId";
import { CustomCardFace } from "@/customCards/components/CustomCardFace";
import { getPlayBlock } from "@/customCards/deck/getPlayBlock";
import { useMediaQuery } from "@/design/useMediaQuery";
import { Icons } from "@/design/icons";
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
  const isCompact = useMediaQuery("(width < 920px)") && !roomMode && decks.length > 1;
  const listRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<HTMLLabelElement>(null);
  useLayoutEffect(() => {
    const list = listRef.current;
    const selected = selectedRef.current;
    if (isCompact || !list || !selected) {
      return;
    }
    const top = selected.offsetTop;
    const bottom = top + selected.offsetHeight;
    if (top < list.scrollTop) {
      list.scrollTop = top;
    } else if (bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = bottom - list.clientHeight;
    }
  }, [selectedDeckId, isCompact]);
  const visibleDecks = isCompact ? decks.filter(({ deckId }) => deckId === selectedDeckId) : decks;
  const deckPicker = isCompact ? (
    <select
      aria-label={t("customCards.play.chooseDeck")}
      value={selectedDeckId}
      onChange={(event) => onSelect(event.target.value)}
    >
      {decks.map(({ deckId, name, isShowcase, deck }) => (
        <option key={deckId} value={deckId}>
          {name} · {t("cardLab.deckCounts", { main: deck.mainDeck.length, eggs: deck.eggDeck.length })}
          {isShowcase ? ` · ${t("customCards.play.showcaseDeck")}` : null}
        </option>
      ))}
    </select>
  ) : null;
  return (
    <fieldset className="cc-play-decks">
      <legend className={roomMode ? undefined : "aegis-sr-only"}>{t("customCards.play.chooseDeck")}</legend>
      <div className="cc-play-decks__list" ref={listRef}>
        {visibleDecks.map(({ deckId, name, isShowcase, deck }) => {
          const cardIds = [...deck.mainDeck, ...deck.eggDeck];
          const cover = cardIds.find(isCustomCardId) ?? cardIds[0];
          const status = getCustomDeckStatus({ deck, customBuild: payload });
          const problem = roomMode
            ? getDeckModeProblem({ deck, payload, mode: roomMode, t })
            : getPlayBlock({ deck, status, t });
          const selected = deckId === selectedDeckId;
          return (
            <label
              key={isCompact ? groupName : deckId}
              ref={selected ? selectedRef : undefined}
              className="cc-play-deck"
            >
              {deckPicker ?? (
                <input
                  type="radio"
                  name={groupName}
                  checked={selected}
                  disabled={Boolean(roomMode && problem)}
                  onChange={() => onSelect(deckId)}
                />
              )}
              <span className="cc-play-deck__cover" aria-hidden="true">
                {cover ? <CustomCardFace cardId={cover} /> : <Icons.Cards size={20} />}
              </span>
              <span className="cc-play-deck__copy">
                <strong>{name}</strong>
                <small>
                  {t("cardLab.deckCounts", { main: deck.mainDeck.length, eggs: deck.eggDeck.length })}
                  {isShowcase ? <span className="cc-play-deck__tag">{t("customCards.play.showcaseDeck")}</span> : null}
                  {status.counts.manual > 0 && !problem ? (
                    <span className="cc-play-deck__problem">{t("customCards.mode.manual")}</span>
                  ) : null}
                </small>
                {problem ? <small className="cc-play-deck__problem">{problem}</small> : null}
              </span>
              {isCompact ? (
                <Icons.ChevronDown size={18} />
              ) : (
                <span className="cc-play-deck__check" aria-hidden="true">
                  {selected ? <Icons.Check size={14} /> : null}
                </span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
