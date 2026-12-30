import { useMemo, useState, type Ref } from "react";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import type { CardDefinition } from "@aegis/shared/cards/types";
import { formatCustomCardId } from "@aegis/shared/customCards/formatCustomCardId";
import { formatCustomCardSet } from "@aegis/shared/customCards/formatCustomCardSet";
import { formatCardViolation, formatCopyLimit } from "@aegis/shared/deckFormat";
import { Chip } from "@/customCards/components/Chip";
import { ChipRow } from "@/customCards/components/ChipRow";
import { EmptyState } from "@/customCards/components/EmptyState";
import { SetVersionTag } from "@/customCards/components/SetVersionTag";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { countActiveFilters } from "@/customCards/deck/countActiveFilters";
import type { CustomDeckSet } from "@/customCards/deck/CustomDeckSet";
import { DeckPoolGroup } from "@/customCards/deck/DeckPoolGroup";
import { PoolSource } from "@/customCards/deck/PoolSource";
import { SetGlyph } from "@/customCards/glyph/SetGlyph";
import { SearchField } from "@/customCards/lab/shared/SearchField";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useMediaQuery } from "@/design/useMediaQuery";
import { activeCollectionCards } from "@/game/decks";
import { useTranslation } from "@/i18n/useTranslation";
import { useCardFilter, type CardFilter } from "@/screens/cardFilters";
import { FilterRail } from "@/screens/FilterRail";
import { sortSearchResults } from "@/screens/sortSearchResults";

type Props = {
  set: CustomDeckSet;
  counts: Readonly<Record<string, number>>;
  hidden: boolean;
  sectionRef: Ref<HTMLElement>;
  onAdd: (cardId: string) => void;
  onRemove: (cardId: string) => void;
  onOpen: (cardId: string) => void;
};

function getSetCards({ customBuild, cardNumbers }: CustomDeckSet): CardDefinition[] {
  return [...cardNumbers]
    .flatMap((cardNumber) => getCardDefinition(formatCustomCardId({ ...customBuild, cardNumber })) ?? [])
    .filter(({ isToken }) => !isToken);
}

function getOfficialCards(): CardDefinition[] {
  return activeCollectionCards().filter(
    ({ cardId }) => !formatCardViolation(cardId, "standard") && formatCopyLimit(cardId, "standard") > 0,
  );
}

export function DeckPool({ set, counts, hidden, sectionRef, ...cardActions }: Props) {
  const { t } = useTranslation();
  const hasRail = useMediaQuery("(width >= 1280px)");
  const [source, setSource] = useState<PoolSource>(PoolSource.ALL.value);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const cards = useMemo(() => [...getSetCards(set), ...getOfficialCards()], [set]);
  const filter = useCardFilter(cards, { colorFilterMode: "all" });
  const { filtered, sort, query, textOnly } = filter;
  const { setCards, officialCards } = useMemo(() => {
    const sorted = sortSearchResults({ cards: filtered, sort, query, textOnly });
    return {
      setCards: source === PoolSource.OFFICIAL.value ? [] : sorted.filter((card) => card.custom),
      officialCards: source === PoolSource.SET.value ? [] : sorted.filter((card) => !card.custom),
    };
  }, [filtered, sort, query, textOnly, source]);
  const shownCount = setCards.length + officialCards.length;
  const activeFilterCount = countActiveFilters(filter);
  const customCardSet = formatCustomCardSet(set.customBuild);
  const railFilter: CardFilter = {
    ...filter,
    availableSets: filter.availableSets.filter((cardSet) => cardSet !== customCardSet),
  };
  const rail = <FilterRail filter={railFilter} showCostFilter showRarityFilter showSort />;

  return (
    <>
      {hasRail ? <div className="cc-deck__rail">{rail}</div> : null}
      <section
        ref={sectionRef}
        className="cc-deck__pool"
        aria-label={t("customDeck.pool.label")}
        tabIndex={-1}
        hidden={hidden}
      >
        <div className="cc-deck__tools">
          <SearchField label={t("customDeck.pool.search")} value={query} onChange={filter.setQuery} />
          {hasRail ? null : (
            <Button variant="secondary" icon={Icons.Filter} onClick={() => setIsFilterOpen(true)}>
              {t("mobile.filters")}
              {activeFilterCount > 0 ? <b className="cc-deck__filter-count">{activeFilterCount}</b> : null}
            </Button>
          )}
        </div>
        <ChipRow label={t("customDeck.pool.source")} scrollable>
          <Chip selected={source === PoolSource.ALL.value} onClick={() => setSource(PoolSource.ALL.value)}>
            {t("customDeck.pool.all")}
          </Chip>
          <Chip selected={source === PoolSource.OFFICIAL.value} onClick={() => setSource(PoolSource.OFFICIAL.value)}>
            {t("customCards.name.official")}
          </Chip>
          <Chip
            selected={source === PoolSource.SET.value}
            leading={<SetGlyph name={set.name} colors={set.colors} iconImageHash={set.iconImageHash} size="tiny" />}
            onClick={() => setSource(PoolSource.SET.value)}
          >
            {set.name} <SetVersionTag build={set.build} />
          </Chip>
        </ChipRow>
        <div className="cc-deck__results">
          {setCards.length > 0 ? (
            <DeckPoolGroup
              title={set.name}
              leading={<SetGlyph name={set.name} colors={set.colors} iconImageHash={set.iconImageHash} size="small" />}
              tag={<SetVersionTag build={set.build} />}
              cards={setCards}
              counts={counts}
              {...cardActions}
            />
          ) : null}
          {officialCards.length > 0 ? (
            <DeckPoolGroup
              title={t("customDeck.pool.official")}
              cards={officialCards}
              counts={counts}
              {...cardActions}
            />
          ) : null}
          {shownCount === 0 ? (
            <EmptyState
              compact
              title={t("customDeck.pool.noMatch")}
              actions={
                <Button
                  variant="secondary"
                  onClick={() => {
                    filter.clear();
                    setSource(PoolSource.ALL.value);
                  }}
                >
                  {t("library.clearFilters")}
                </Button>
              }
            />
          ) : null}
        </div>
      </section>
      {isFilterOpen && !hasRail ? (
        <SheetDialog
          title={t("mobile.filters")}
          onClose={() => setIsFilterOpen(false)}
          footer={
            <Button onClick={() => setIsFilterOpen(false)}>
              {t(shownCount === 1 ? "customDeck.pool.showOne" : "customDeck.pool.showOther", { count: shownCount })}
            </Button>
          }
        >
          <div className="cc-deck-filter-sheet">{rail}</div>
        </SheetDialog>
      ) : null}
    </>
  );
}
