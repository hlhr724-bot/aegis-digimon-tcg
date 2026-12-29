import { canAddCustomCard } from "@aegis/shared/customCards/canAddCustomCard";
import { useMemo, useState } from "react";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomPublishBlockerCode } from "@aegis/shared/customCards/CustomPublishBlockerCode";
import type { CustomSetCard, OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { formatCustomCardDisplayId } from "@aegis/shared/customCards/formatCustomCardDisplayId";
import { formatCustomCardId } from "@aegis/shared/customCards/formatCustomCardId";
import { hasCustomCardEffectText } from "@aegis/shared/customCards/hasCustomCardEffectText";
import { Chip } from "@/customCards/components/Chip";
import { ChipRow } from "@/customCards/components/ChipRow";
import { CustomCardTile } from "@/customCards/components/CustomCardTile";
import { EmptyState } from "@/customCards/components/EmptyState";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { CardListFilter } from "@/customCards/lab/shared/CardListFilter";
import { DashedAction } from "@/customCards/lab/shared/DashedAction";
import { LimitMeter } from "@/customCards/lab/shared/LimitMeter";
import { SearchField } from "@/customCards/lab/shared/SearchField";
import { isCardChanged } from "@/customCards/lab/workspace/isCardChanged";
import { isManualCard } from "@/customCards/lab/workspace/isManualCard";
import { listCardsWithoutImage } from "@/customCards/lab/workspace/listCardsWithoutImage";
import { ReadyPanel } from "@/customCards/lab/workspace/ReadyPanel";
import { SetBreakdown } from "@/customCards/lab/workspace/SetBreakdown";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/workspace.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  set: OwnCustomSet;
  customBuild: CustomBuildReference;
  onDelete: (card: CustomSetCard) => void;
  onMakeImages: () => void;
  onPasteCards: () => void;
  onSeeProblems: () => void;
};

const CARD_PROBLEM_KEYS: Partial<Record<CustomPublishBlockerCode, TranslationKey>> = {
  [CustomPublishBlockerCode.FACE_MISSING.value]: "cardLab.workspace.faceMissing",
  [CustomPublishBlockerCode.ART_MISSING.value]: "cardLab.workspace.artMissing",
  [CustomPublishBlockerCode.SCRIPT_INVALID.value]: "cardLab.workspace.scriptProblem",
};

type SearchParams = { set: OwnCustomSet; card: CustomSetCard; search: string };

function matchesSearch({ set: { setCode }, card: { cardNumber, facts }, search }: SearchParams): boolean {
  const {
    name,
    effectText,
    inheritedEffectText,
    securityEffectText,
    optionName,
    optionEffectText,
    linkEffectText,
    types,
  } = facts;
  return [
    name,
    formatCustomCardDisplayId({ setCode, cardNumber }),
    effectText,
    inheritedEffectText,
    securityEffectText,
    optionName,
    optionEffectText,
    linkEffectText,
    ...types,
  ]
    .join(" ")
    .toLowerCase()
    .includes(search.trim().toLowerCase());
}

export function WorkspaceCards({
  set,
  customBuild,
  navigate,
  onDelete,
  onMakeImages,
  onPasteCards,
  onSeeProblems,
}: Props) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CardListFilter>(CardListFilter.ALL.value);
  const { setId, cards, latestBuild, publishBlockers } = set;
  const problemKeys = useMemo(
    () =>
      new Map(
        [...publishBlockers].reverse().map(({ cardNumber, code }) => [cardNumber, CARD_PROBLEM_KEYS[code]] as const),
      ),
    [publishBlockers],
  );
  const isFull = !canAddCustomCard(set);
  const missingImageCount = listCardsWithoutImage(cards).length;
  const addCard = () => navigate(customCardsRoutes.newCard({ setId }));

  if (cards.length === 0 && isFull) {
    return <p className="cc-lab-lead">{t("cardLab.workspace.noNumbers")}</p>;
  }
  if (cards.length === 0) {
    return (
      <EmptyState
        title={t("cardLab.workspace.emptyTitle")}
        body={t("cardLab.workspace.emptyBody")}
        actions={
          <>
            <Button icon={Icons.Plus} onClick={addCard}>
              {t("cardLab.workspace.addCard")}
            </Button>
            <Button variant="secondary" onClick={onPasteCards}>
              {t("cardLab.pasteCards.title")}
            </Button>
          </>
        }
      />
    );
  }

  const filters = [
    { value: CardListFilter.ALL.value, label: t("cardLab.set.filterAll"), cards },
    {
      value: CardListFilter.SCRIPTED.value,
      label: t("customCards.mode.scripted"),
      cards: cards.filter((card) => !isManualCard(card)),
    },
    { value: CardListFilter.MANUAL.value, label: t("customCards.mode.manual"), cards: cards.filter(isManualCard) },
    {
      value: CardListFilter.NEEDS_WORK.value,
      label: t("cardLab.workspace.needsWork"),
      cards: cards.filter(({ cardNumber }) => problemKeys.has(cardNumber)),
    },
  ];
  const shownCards = (filters.find(({ value }) => value === filter)?.cards ?? cards).filter((card) =>
    matchesSearch({ set, card, search }),
  );
  const isNarrowed = search.trim() !== "" || filter !== CardListFilter.ALL.value;

  function getCardState(card: CustomSetCard): string {
    const problemKey = problemKeys.get(card.cardNumber);
    const states = [t(`library.kind.${card.facts.kind}`)];
    if (!hasCustomCardEffectText(card.facts)) {
      states.push(t("cardLab.workspace.noEffect"));
    }
    if (!problemKey && isCardChanged({ card, set })) {
      states.push(t("cardLab.workspace.changed", { version: latestBuild?.version ?? 1 }));
    }
    return states.join(" · ");
  }

  function renderCard(card: CustomSetCard) {
    const { cardNumber, facts } = card;
    const name = facts.name || t("customCards.name.unnamedCard");
    const problemKey = problemKeys.get(cardNumber);
    return (
      <CustomCardTile
        key={cardNumber}
        cardId={formatCustomCardId({ ...customBuild, cardNumber })}
        openLabel={t("cardLab.mine.editNamed", { name })}
        onOpen={() => navigate(customCardsRoutes.editCard({ setId, cardNumber }))}
        state={
          <>
            <span>{getCardState(card)}</span>
            {problemKey ? <em>{t(problemKey)}</em> : null}
          </>
        }
        controls={
          <IconButton
            variant="ghost"
            label={t("cardLab.workspace.deleteNamed", { name })}
            onClick={() => onDelete(card)}
          >
            <Icons.Trash size={18} />
          </IconButton>
        }
      />
    );
  }

  return (
    <div className="cc-lab-columns cc-workspace-cards">
      <ReadyPanel set={set} navigate={navigate} onSeeAll={onSeeProblems} />
      <div className="cc-workspace-cards__main">
        <div className="cc-workspace-cards__tools">
          <SearchField label={t("cardLab.workspace.searchCards")} value={search} onChange={setSearch} />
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
        </div>
        {isFull ? (
          <p className="cc-lab-lead">
            {cards.length >= customCardLimits.cardsPerSet
              ? t("cardLab.workspace.cardLimit", { count: cards.length })
              : t("cardLab.workspace.noNumbers")}
          </p>
        ) : null}
        {isFull && missingImageCount === 0 ? null : (
          <div className="cc-workspace-cards__actions">
            {isFull ? null : (
              <Button variant="secondary" size="sm" onClick={onPasteCards}>
                {t("cardLab.pasteCards.title")}
              </Button>
            )}
            {missingImageCount === 0 ? null : (
              <Button variant="secondary" size="sm" onClick={onMakeImages}>
                {`${t("cardLab.cardImages.title")} (${missingImageCount})`}
              </Button>
            )}
          </div>
        )}
        {shownCards.length === 0 ? (
          <EmptyState
            compact
            title={t("cardLab.workspace.noCardMatch")}
            actions={
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch("");
                  setFilter(CardListFilter.ALL.value);
                }}
              >
                {t("cardLab.workspace.showAll")}
              </Button>
            }
          />
        ) : (
          <div className="cc-card-grid cc-workspace-grid">
            {isNarrowed || isFull ? null : <DashedAction title={t("cardLab.workspace.addCard")} onClick={addCard} />}
            {shownCards.map(renderCard)}
          </div>
        )}
      </div>
      <aside className="cc-workspace-cards__aside">
        <LimitMeter
          label={t("cardLab.workspace.cardsUsed")}
          value={cards.length}
          limit={customCardLimits.cardsPerSet}
        />
        <SetBreakdown cards={cards} />
      </aside>
    </div>
  );
}
