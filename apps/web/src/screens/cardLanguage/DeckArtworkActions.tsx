import { CardImageLanguage } from "@aegis/shared/cards/CardImageLanguage";
import { useId, useState } from "react";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import type { DeckListing } from "@/game/decks";
import { useTranslation } from "@/i18n/useTranslation";
import { convertDeckCardLanguage } from "@/screens/cardLanguage/convertDeckCardLanguage";
import { convertDeckToParallelArts } from "@/screens/cardLanguage/convertDeckToParallelArts";

type Params = {
  buildDeck: () => DeckListing;
  empty: boolean;
  onChange: (deck: DeckListing) => void;
};

export function DeckArtworkActions({ buildDeck, empty, onChange }: Params) {
  const { t } = useTranslation();
  const labelId = useId();
  const [unavailable, setUnavailable] = useState<number>();

  function applyResult(result: { deck: DeckListing; unavailable: number }) {
    onChange(result.deck);
    setUnavailable(result.unavailable);
  }

  return (
    <div className="deck-artwork-actions">
      <span id={labelId}>{t("deck.artwork.language")}</span>
      <div className="deck-artwork-actions__buttons" role="group" aria-labelledby={labelId}>
        {Object.values(CardImageLanguage).map((language) => (
          <Button
            key={language.value}
            variant="secondary"
            size="sm"
            disabled={empty}
            onClick={() => applyResult(convertDeckCardLanguage({ deck: buildDeck(), language: language.value }))}
          >
            {language.label}
          </Button>
        ))}
      </div>
      <Button
        variant="secondary"
        size="sm"
        icon={Icons.Palette}
        disabled={empty}
        onClick={() => applyResult(convertDeckToParallelArts(buildDeck()))}
      >
        {t("deck.artwork.parallel")}
      </Button>
      <div role="status" aria-live="polite">
        {unavailable === 0 ? t("deck.artwork.done") : null}
        {unavailable ? t("deck.artwork.unavailable", { count: unavailable }) : null}
      </div>
    </div>
  );
}
