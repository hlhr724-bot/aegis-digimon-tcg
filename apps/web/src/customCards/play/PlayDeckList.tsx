import { useId, useLayoutEffect, useRef } from "react";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { getCustomDeckStatus } from "@aegis/shared/customCards/getCustomDeckStatus";
import { isCustomCardId } from "@aegis/shared/customCards/isCustomCardId";
import { CustomCardFace } from "@/customCards/components/CustomCardFace";
import { Icons } from "@/design/icons";
import { getDeckModeProblem } from "@/customCards/play/getDeckModeProblem";
import type { PlayDeck } from "@/customCards/play/PlayDeck";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/play/customPlay.css";

type Props = {
  decks: readonly PlayDeck[];
  payload: CustomBuildPayload;
  selected: PlayDeck | undefined;
  onSelect: (choice: Pick<PlayDeck, "deckId" | "isShowcase">) => void;
  roomMode: CustomPlayMode;
};

export function PlayDeckList({ decks, payload, selected, onSelect, roomMode }: Props) {
  const { t } = useTranslation();
  const groupName = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<HTMLLabelElement>(null);
  useLayoutEffect(() => {
    const list = listRef.current;
    const selectedLabel = selectedRef.current;
    if (!list || !selectedLabel) {
      return;
    }
    const top = selectedLabel.offsetTop;
    const bottom = top + selectedLabel.offsetHeight;
    if (top < list.scrollTop) {
      list.scrollTop = top;
    } else if (bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = bottom - list.clientHeight;
    }
  }, [selected]);
  return (
    <fieldset className="cc-play-decks">
      <legend>{t("customCards.play.chooseDeck")}</legend>
      <div className="cc-play-decks__list" ref={listRef}>
        {decks.map(({ deckId, name, isShowcase, deck }) => {
          const cardIds = [...deck.mainDeck, ...deck.eggDeck];
          const cover = cardIds.find(isCustomCardId) ?? cardIds[0];
          const status = getCustomDeckStatus({ deck, customBuild: payload });
          const problem = getDeckModeProblem({ deck, payload, mode: roomMode, t });
          const checked = selected?.deckId === deckId && selected.isShowcase === isShowcase;
          return (
            <label
              key={JSON.stringify([isShowcase, deckId])}
              ref={checked ? selectedRef : undefined}
              className="cc-play-deck"
            >
              <input
                type="radio"
                name={groupName}
                checked={checked}
                disabled={Boolean(problem)}
                onChange={() => onSelect({ deckId, isShowcase })}
              />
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
              <span className="cc-play-deck__check" aria-hidden="true">
                {checked ? <Icons.Check size={14} /> : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
