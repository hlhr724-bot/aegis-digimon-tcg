import { useMemo, useState } from "react";
import { OPENING_HAND_SIZE } from "@aegis/shared/rules/OPENING_HAND_SIZE";
import { CardFull } from "@/design/cards";
import { Icons } from "@/design/icons";
import { Button, Dialog, IconButton } from "@/design/primitives";
import type { DeckListing } from "@/game/decks";
import { useTranslation } from "@/i18n";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import "@/screens/openingHandPicker.css";

type Params = {
  deck: Pick<DeckListing, "mainDeck" | "mainDeckArts">;
  initialHand: readonly string[];
  onChoose: (hand: readonly string[]) => void;
  onClose: () => void;
};

export function OpeningHandPicker({ deck, initialHand, onChoose, onClose }: Params) {
  const { t } = useTranslation();
  const getCardName = useTranslatedCardName();
  const [hand, setHand] = useState(initialHand);
  const cards = useMemo(
    () =>
      [...new Set(deck.mainDeck)].map((cardId) => ({
        cardId,
        artId: deck.mainDeckArts?.[deck.mainDeck.indexOf(cardId)],
        copies: deck.mainDeck.filter((entry) => entry === cardId).length,
      })),
    [deck],
  );
  const complete = hand.length === OPENING_HAND_SIZE;

  function removeCopy(cardId: string): void {
    setHand((current) => {
      const copy = current.lastIndexOf(cardId);
      return current.filter((_, index) => index !== copy);
    });
  }

  return (
    <Dialog className="opening-hand-picker" labelledBy="opening-hand-picker-title" onClose={onClose}>
      <header className="opening-hand-picker__header">
        <h2 id="opening-hand-picker-title">{t("openingHand.title")}</h2>
        <IconButton variant="ghost" size="sm" label={t("common.close")} onClick={onClose}>
          <Icons.X size={18} />
        </IconButton>
      </header>
      <p className="opening-hand-picker__hint">{t("openingHand.hint", { count: OPENING_HAND_SIZE })}</p>
      <ul className="opening-hand-picker__grid">
        {cards.map(({ cardId, artId, copies }) => {
          const chosen = hand.filter((entry) => entry === cardId).length;
          const card = `${getCardName(cardId)} · ${cardId}`;
          return (
            <li key={cardId} data-chosen={chosen > 0 || undefined}>
              <CardFull cardId={cardId} artId={artId} width={120} zoomOnHover={false} />
              <span>{getCardName(cardId)}</span>
              <small>{cardId}</small>
              <div className="opening-hand-picker__copies">
                <IconButton
                  variant="secondary"
                  size="sm"
                  label={t("openingHand.remove", { card })}
                  disabled={chosen === 0}
                  onClick={() => removeCopy(cardId)}
                >
                  <Icons.Minus size={16} />
                </IconButton>
                <span>
                  {chosen}/{copies}
                </span>
                <IconButton
                  variant="secondary"
                  size="sm"
                  label={t("openingHand.add", { card })}
                  disabled={complete || chosen === copies}
                  onClick={() => setHand((current) => [...current, cardId])}
                >
                  <Icons.Plus size={16} />
                </IconButton>
              </div>
            </li>
          );
        })}
      </ul>
      <footer className="opening-hand-picker__footer">
        <span role="status">{t("openingHand.progress", { count: hand.length, total: OPENING_HAND_SIZE })}</span>
        <Button variant="secondary" onClick={() => onChoose([])}>
          {t("openingHand.useRandom")}
        </Button>
        <Button disabled={!complete} onClick={() => onChoose(hand)}>
          {t("common.confirm")}
        </Button>
      </footer>
    </Dialog>
  );
}
