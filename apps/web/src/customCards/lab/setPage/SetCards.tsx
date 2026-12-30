import { useState } from "react";
import type { CustomBuildCard, CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { Chip } from "@/customCards/components/Chip";
import { ChipRow } from "@/customCards/components/ChipRow";
import { CustomCardGrid } from "@/customCards/components/CustomCardGrid";
import { CustomCardTile } from "@/customCards/components/CustomCardTile";
import { CustomCardZoomDialog } from "@/customCards/components/CustomCardZoomDialog";
import { CardListFilter } from "@/customCards/lab/shared/CardListFilter";
import { Alert } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  payload: CustomBuildPayload;
  onReport?: (card: { name: string; cardNumber: number }) => void;
};

export function SetCards({ payload: { cards }, onReport }: Props) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<CardListFilter>(CardListFilter.ALL.value);
  const [openCard, setOpenCard] = useState<CustomBuildCard>();
  const scriptedCards = cards.filter(({ definition }) => definition.custom.isScripted);
  const manualCards = cards.filter(({ definition }) => !definition.custom.isScripted);
  const filters = [
    { value: CardListFilter.ALL.value, label: t("cardLab.set.filterAll"), cards },
    { value: CardListFilter.SCRIPTED.value, label: t("customCards.mode.scripted"), cards: scriptedCards },
    { value: CardListFilter.MANUAL.value, label: t("customCards.mode.manual"), cards: manualCards },
  ];
  const shownCards = filters.find(({ value }) => value === filter)?.cards ?? cards;
  return (
    <>
      {manualCards.length > 0 ? (
        <ChipRow label={t("cardLab.set.filter")} scrollable>
          {filters.map((option) => (
            <Chip
              key={option.value}
              selected={option.value === filter}
              count={option.cards.length}
              onClick={() => setFilter(option.value)}
            >
              {option.label}
            </Chip>
          ))}
        </ChipRow>
      ) : null}
      {filter === CardListFilter.MANUAL.value ? (
        <Alert title={t("cardLab.set.manualTitle")}>{t("cardLab.set.manualBody")}</Alert>
      ) : null}
      <CustomCardGrid>
        {shownCards.map((card) => (
          <CustomCardTile
            key={card.definition.cardId}
            cardId={card.definition.cardId}
            onOpen={() => setOpenCard(card)}
          />
        ))}
      </CustomCardGrid>
      {openCard ? (
        <CustomCardZoomDialog
          cardId={openCard.definition.cardId}
          onClose={() => setOpenCard(undefined)}
          onReport={
            onReport
              ? () => {
                  setOpenCard(undefined);
                  onReport({
                    name: openCard.definition.nameEn,
                    cardNumber: openCard.definition.custom.cardNumber,
                  });
                }
              : undefined
          }
        />
      ) : null}
    </>
  );
}
