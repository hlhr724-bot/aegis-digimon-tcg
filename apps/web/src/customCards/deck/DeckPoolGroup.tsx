import { useId, useState, type ReactNode } from "react";
import type { CardDefinition } from "@aegis/shared/cards/types";
import { formatCopyLimit } from "@aegis/shared/deckFormat";
import { CustomCardGrid } from "@/customCards/components/CustomCardGrid";
import { CustomCardTile } from "@/customCards/components/CustomCardTile";
import { Icons } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  title: string;
  leading?: ReactNode;
  tag?: ReactNode;
  cards: readonly CardDefinition[];
  counts: Readonly<Record<string, number>>;
  onAdd: (cardId: string) => void;
  onRemove: (cardId: string) => void;
  onOpen: (cardId: string) => void;
};

const PAGE_SIZE = 60;

export function DeckPoolGroup({ title, leading, tag, cards, counts, onAdd, onRemove, onOpen }: Props) {
  const { t } = useTranslation();
  const getCardName = useTranslatedCardName();
  const titleId = useId();
  const [reveal, setReveal] = useState({ cards, size: PAGE_SIZE });
  const shownSize = reveal.cards === cards ? reveal.size : PAGE_SIZE;
  return (
    <section className="cc-deck-group" aria-labelledby={titleId}>
      <header>
        {leading}
        <h2 id={titleId}>{title}</h2>
        {tag}
        <small>
          {t(cards.length === 1 ? "customCards.set.cardCountOne" : "customCards.set.cardCountOther", {
            count: cards.length,
          })}
        </small>
      </header>
      <CustomCardGrid>
        {cards.slice(0, shownSize).map(({ cardId }) => {
          const count = counts[cardId] ?? 0;
          const name = getCardName(cardId) || t("customCards.name.unnamedCard");
          return (
            <CustomCardTile
              key={cardId}
              cardId={cardId}
              openLabel={t("customDeck.pool.add", { name, count })}
              count={count > 0 ? count : undefined}
              limit={formatCopyLimit(cardId, "standard")}
              onOpen={onAdd}
              controls={
                <>
                  <IconButton
                    variant="secondary"
                    label={t("customDeck.pool.remove", { name })}
                    disabled={count === 0}
                    onClick={() => onRemove(cardId)}
                  >
                    −
                  </IconButton>
                  <IconButton
                    variant="ghost"
                    label={t("customCards.card.view", { name })}
                    onClick={() => onOpen(cardId)}
                  >
                    <Icons.Info size={18} />
                  </IconButton>
                </>
              }
            />
          );
        })}
      </CustomCardGrid>
      {cards.length > shownSize ? (
        <Button
          className="cc-deck-group__more"
          variant="secondary"
          onClick={() => setReveal({ cards, size: shownSize + PAGE_SIZE })}
        >
          {t("customDeck.pool.more")}
        </Button>
      ) : null}
    </section>
  );
}
