import { deckFormatLabel } from "@/screens/deckFormatLabel";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import { useState } from "react";
import { DropdownMenu } from "radix-ui";
import { deckLegality, formatRestrictionLabel, deckFormat, type CommunityPublication } from "@aegis/shared";
import { useCommunityPublications } from "@/community/useCommunityPublications";
import { Badge, Button, ColorDot, Field } from "@/design/primitives";
import { PageHeader } from "@/design/PageHeader";
import { StatStrip } from "@/design/surfaces";
import { CoverThumb } from "@/design/cards";
import { Icons, type IconComponent } from "@/design/icons";
import {
  createBlankDeck,
  deckBlurbLabel,
  displayCoverArt,
  displayCoverCard,
  parseDeckList,
  type DeckListing,
} from "@/game/decks";
import { useTranslation } from "@/i18n/useTranslation";
import type { TranslationKey } from "@/i18n/translationTypes";
import { DeckDeleteModal, DeckImportModal } from "@/screens/DeckTextModals";
import { DeckImageButton } from "@/screens/DeckImageButton";
import { FamousDeckListDialog } from "@/screens/FamousDeckListDialog";
import { DeckPublishModal, type PublishMode } from "@/screens/DeckPublishModal";
import { EGG_TARGET, MAIN_TARGET, toCountMap } from "@/screens/deckCounts";
import { DeckTypeBreakdown } from "@/screens/DeckTypeBreakdown";
import {
  DECK_LIST_SORTS,
  deckColors,
  isDeckListSort,
  orderDecks,
  setDeckListSort,
  useDeckListSort,
  type DeckListSort,
} from "@/screens/deckListOrder";
import { placeFavoriteDecksFirst } from "@/screens/favoriteDecks/placeFavoriteDecksFirst";
import { setDeckFavorite } from "@/screens/favoriteDecks/setDeckFavorite";
import { useFavoriteDeckIds } from "@/screens/favoriteDecks/useFavoriteDeckIds";
import { deckHasBetaCards } from "@/screens/deckHasBetaCards";
import "@/design/pageHeader.css";
import { listDeckFolders } from "@/screens/deckFolders/listDeckFolders";
import { DeckFolderDialog } from "@/screens/deckFolders/DeckFolderDialog";
import { DeckListLayout } from "@/screens/deckListLayout/DeckListLayout";
import { setDeckListLayout } from "@/screens/deckListLayout/setDeckListLayout";
import { useDeckListLayout } from "@/screens/deckListLayout/useDeckListLayout";
import { DeckGallery } from "@/screens/deckListLayout/DeckGallery";
import { DeckPerformanceActions } from "@/screens/deckPerformance/DeckPerformanceActions";
import { DeckPerformanceSummary } from "@/screens/deckPerformance/DeckPerformanceSummary";
import { useSavedDeckPerformance, type SavedDeckPerformance } from "@/screens/deckPerformance/useSavedDeckPerformance";
import "@/screens/deckList.css";
import "@/screens/deckPerformance/deckPerformance.css";

const SORT_LABELS: Record<DeckListSort, TranslationKey> = {
  recent: "redesign.decks.list.sortRecent",
  name: "redesign.decks.list.sortName",
  color: "redesign.decks.list.sortColor",
};

type DeckListParams = {
  decks: DeckListing[];
  activeDeckId: string;
  onEdit: (deck: DeckListing) => void;
  onNew: () => void;
  onSelectDeck: (id: string) => void;
  onDuplicate: (deck: DeckListing) => void;
  onDelete: (id: string) => void;
  onPlay: () => void;
  onTest: (deck: DeckListing) => void;
  onMoveToFolder?: (deck: DeckListing, folder: string | undefined) => void;
  signedIn?: boolean;
};

type CountPublishedDecksParams = {
  decks: readonly DeckListing[];
  publications: ReadonlyMap<string, CommunityPublication>;
};

function countPublishedDecks({ decks, publications }: CountPublishedDecksParams): number {
  return decks.filter((deck) => {
    const publication = publications.get(deck.id);
    return publication !== undefined && publication.status !== "hidden";
  }).length;
}

export function DeckList({
  decks,
  activeDeckId,
  onEdit,
  onNew,
  onSelectDeck,
  onDuplicate,
  onDelete,
  onPlay,
  onTest,
  onMoveToFolder,
  signedIn = false,
}: DeckListParams) {
  const { t } = useTranslation();
  const [importing, setImporting] = useState(false);
  const [deleting, setDeleting] = useState<DeckListing | null>(null);
  const [viewing, setViewing] = useState<DeckListing | null>(null);
  const [query, setQuery] = useState("");
  const folders = listDeckFolders(decks);
  const unfiledCount = decks.filter((deck) => !deck.folder).length;
  const [chosenFolder, setChosenFolder] = useState<string | null>();
  const folder =
    (chosenFolder === null && unfiledCount > 0) || (chosenFolder && folders.includes(chosenFolder))
      ? chosenFolder
      : undefined;
  const [moving, setMoving] = useState<DeckListing | null>(null);
  const sort = useDeckListSort();
  const layout = useDeckListLayout();
  const favoriteDeckIds = useFavoriteDeckIds();
  const folderDecks = folder === undefined ? decks : decks.filter((deck) => (deck.folder ?? null) === folder);
  const shownDecks = placeFavoriteDecksFirst({ decks: orderDecks(folderDecks, sort, query), favoriteDeckIds });
  const [publishing, setPublishing] = useState<{ deck: DeckListing; mode: PublishMode } | null>(null);
  const { publications, publish, requestReview, unpublish } = useCommunityPublications(signedIn);
  const performance = useSavedDeckPerformance({ enabled: signedIn && layout === DeckListLayout.PERFORMANCE.value });

  const handleImport = (text: string) => {
    const result = parseDeckList(text);
    const base = createBlankDeck(decks, undefined, t("deck.newDeckName"));
    onEdit({
      ...base,
      mainDeck: result.mainDeck,
      eggDeck: result.eggDeck,
      mainDeckArts: result.mainDeckArts,
      eggDeckArts: result.eggDeckArts,
    });
    setImporting(false);
  };

  const activeDeck = decks.find((deck) => deck.id === activeDeckId);
  const readyCount = decks.filter((deck) => deckLegality(deck, { format: deck.format }).legal).length;
  const stats = [
    { label: t("redesign.decks.list.statDecks"), value: decks.length },
    { label: t("redesign.decks.list.statReady"), value: readyCount },
    ...(signedIn
      ? [{ label: t("redesign.decks.list.statPublished"), value: countPublishedDecks({ decks, publications }) }]
      : []),
  ];

  return (
    <main className="aegis-page deck-list-page">
      <div className="aegis-page__wrap">
        <PageHeader
          title={t("deck.title")}
          actions={
            <>
              <Button size="sm" variant="secondary" icon={Icons.Upload} onClick={() => setImporting(true)}>
                {t("common.import")}
              </Button>
              <Button size="sm" icon={Icons.Plus} onClick={onNew}>
                {t("deck.new")}
              </Button>
            </>
          }
        />

        {importing ? <DeckImportModal onImport={handleImport} onClose={() => setImporting(false)} /> : null}
        {deleting ? (
          <DeckDeleteModal
            deck={deleting}
            onConfirm={() => {
              onDelete(deleting.id);
              setDeleting(null);
            }}
            onClose={() => setDeleting(null)}
          />
        ) : null}
        {moving && onMoveToFolder ? (
          <DeckFolderDialog
            deck={moving}
            folders={folders}
            onMove={(next) => {
              onMoveToFolder(moving, next);
              setMoving(null);
            }}
            onClose={() => setMoving(null)}
          />
        ) : null}
        {viewing ? (
          <FamousDeckListDialog
            deck={viewing}
            collection=""
            eyebrow={t("deck.eyebrow")}
            active={viewing.id === activeDeckId}
            onClose={() => setViewing(null)}
          />
        ) : null}
        {publishing ? (
          <DeckPublishModal
            deck={publishing.deck}
            mode={publishing.mode}
            onPublish={publish}
            onRequestReview={requestReview}
            onUnpublish={unpublish}
            onClose={() => setPublishing(null)}
          />
        ) : null}

        <div className="aegis-page__body">
          {decks.length > 0 ? (
            <section className="deck-list-panel deck-list-summary" aria-label={t("deck.eyebrow")}>
              <div className="deck-list-summary__active">
                <span className="deck-list-summary__cover" aria-hidden="true">
                  {activeDeck ? (
                    <CoverThumb
                      key={displayCoverCard(activeDeck)}
                      coverCardId={displayCoverCard(activeDeck)}
                      artId={displayCoverArt(activeDeck)}
                      sigilColor={activeDeck.color}
                      sigilSize={22}
                    />
                  ) : (
                    <Icons.Cards size={18} />
                  )}
                </span>
                <span className="deck-list-summary__active-text">
                  <span className="deck-list-summary__eyebrow">{t("redesign.decks.list.statActive")}</span>
                  <b>{activeDeck?.name ?? t("common.none")}</b>
                </span>
              </div>
              <StatStrip className="deck-list-summary__stats" stats={stats} />
            </section>
          ) : null}

          <section className="deck-list-panel deck-list-section" aria-labelledby="deck-list-saved-title">
            <div className="deck-list-section__header">
              <h2 id="deck-list-saved-title" className="deck-list-section__title">
                {t("redesign.decks.list.saved")}
                {decks.length > 0 ? <span className="deck-list-section__count">{decks.length}</span> : null}
              </h2>
              {decks.length > 0 ? (
                <div className="deck-list-toolbar">
                  <div className="deck-segmented" role="group" aria-label={t("deck.viewLabel")}>
                    {Object.values(DeckListLayout).map((option) => {
                      const Icon = Icons[option.icon];
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={layout === option.value}
                          aria-label={t(option.labelKey)}
                          title={t(option.labelKey)}
                          onClick={() => setDeckListLayout(option.value)}
                        >
                          <Icon size={14} />
                        </button>
                      );
                    })}
                  </div>
                  <Field
                    className="deck-list-toolbar__search"
                    label={t("redesign.decks.list.search")}
                    name="deckListSearch"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t("redesign.decks.list.searchPlaceholder")}
                  />
                  <label className="deck-list-toolbar__sort">
                    <span className="aegis-sr-only">{t("redesign.decks.list.sort")}</span>
                    <select
                      value={sort}
                      onChange={(event) => {
                        if (isDeckListSort(event.target.value)) {
                          setDeckListSort(event.target.value);
                        }
                      }}
                    >
                      {DECK_LIST_SORTS.map((option) => (
                        <option key={option} value={option}>
                          {t(SORT_LABELS[option])}
                        </option>
                      ))}
                    </select>
                    <Icons.ChevronDown className="deck-list-toolbar__chevron" size={16} />
                  </label>
                </div>
              ) : null}
            </div>
            {folders.length > 0 ? (
              <div className="deck-folder-tabs" role="group" aria-label={t("deck.folder")}>
                <button
                  type="button"
                  className="deck-folder-chip"
                  aria-pressed={folder === undefined}
                  onClick={() => setChosenFolder(undefined)}
                >
                  {t("deck.folderAll")}
                  <span className="deck-folder-chip__count">{decks.length}</span>
                </button>
                {folders.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className="deck-folder-chip"
                    aria-pressed={folder === option}
                    onClick={() => setChosenFolder(option)}
                  >
                    <Icons.Folder size={14} />
                    {option}
                    <span className="deck-folder-chip__count">
                      {decks.filter((deck) => deck.folder === option).length}
                    </span>
                  </button>
                ))}
                {unfiledCount > 0 ? (
                  <button
                    type="button"
                    className="deck-folder-chip"
                    aria-pressed={folder === null}
                    onClick={() => setChosenFolder(null)}
                  >
                    {t("deck.folderNone")}
                    <span className="deck-folder-chip__count">{unfiledCount}</span>
                  </button>
                ) : null}
              </div>
            ) : null}
            <DeckListContent
              decks={decks}
              shownDecks={shownDecks}
              layout={layout}
              query={query}
              activeDeckId={activeDeckId}
              favoriteDeckIds={favoriteDeckIds}
              signedIn={signedIn}
              publications={publications}
              performance={performance}
              onNew={onNew}
              onEdit={onEdit}
              onView={setViewing}
              onSelectDeck={onSelectDeck}
              onPlay={onPlay}
              onDuplicate={onDuplicate}
              onDelete={setDeleting}
              onPublishAction={(deck, mode) => setPublishing({ deck, mode })}
              onTest={onTest}
              onMoveToFolder={onMoveToFolder ? setMoving : undefined}
            />
          </section>
        </div>
      </div>
    </main>
  );
}

type DeckListContentParams = {
  decks: readonly DeckListing[];
  shownDecks: readonly DeckListing[];
  layout: DeckListLayout;
  query: string;
  activeDeckId: string;
  favoriteDeckIds: readonly string[];
  signedIn: boolean;
  publications: ReadonlyMap<string, CommunityPublication>;
  performance: SavedDeckPerformance | undefined;
  onNew: () => void;
  onEdit: (deck: DeckListing) => void;
  onView: (deck: DeckListing) => void;
  onSelectDeck: (id: string) => void;
  onPlay: () => void;
  onDuplicate: (deck: DeckListing) => void;
  onDelete: (deck: DeckListing) => void;
  onPublishAction: (deck: DeckListing, mode: PublishMode) => void;
  onTest: (deck: DeckListing) => void;
  onMoveToFolder?: (deck: DeckListing) => void;
};

function DeckListContent({
  decks,
  shownDecks,
  layout,
  query,
  activeDeckId,
  favoriteDeckIds,
  signedIn,
  publications,
  performance,
  onNew,
  onEdit,
  onView,
  onSelectDeck,
  onPlay,
  onDuplicate,
  onDelete,
  onPublishAction,
  onTest,
  onMoveToFolder,
}: DeckListContentParams) {
  const { t } = useTranslation();
  if (decks.length === 0) {
    return (
      <div className="deck-list-empty">
        <p role="status">{t("deck.empty")}</p>
        <Button size="sm" icon={Icons.Plus} onClick={onNew}>
          {t("deck.new")}
        </Button>
      </div>
    );
  }
  if (shownDecks.length === 0) {
    return (
      <div className="deck-list-empty">
        <p role="status">{t("redesign.decks.list.noMatches", { query: query.trim() })}</p>
      </div>
    );
  }
  const showPerformance = layout === DeckListLayout.PERFORMANCE.value;
  if (layout === DeckListLayout.GALLERY.value) {
    return <DeckGallery decks={shownDecks} activeDeckId={activeDeckId} onEdit={onEdit} />;
  }
  return (
    <>
      {showPerformance && !signedIn ? (
        <p className="deck-list-performance-note">{t("deck.performance.signedOut")}</p>
      ) : null}
      <div className="deck-list-table" data-layout={layout} role="table" aria-labelledby="deck-list-saved-title">
        <div className="deck-list-table__head" role="rowgroup">
          <div className="deck-list-table__row" role="row">
            <span role="columnheader">{t("redesign.decks.list.columnDeck")}</span>
            {showPerformance ? (
              <>
                <span role="columnheader">{t("deck.viewPerformance")}</span>
                <span role="columnheader">{t("deck.performance.mvp")}</span>
              </>
            ) : (
              <span role="columnheader">{t("redesign.decks.list.columnColors")}</span>
            )}
            <span role="columnheader">
              <span className={showPerformance ? undefined : "aegis-sr-only"}>
                {t("redesign.decks.list.columnActions")}
              </span>
            </span>
          </div>
        </div>
        <div className="deck-list-grid" role="rowgroup">
          {shownDecks.map((deck) => (
            <DeckListRow
              key={deck.id}
              deck={deck}
              active={deck.id === activeDeckId}
              favorite={favoriteDeckIds.includes(deck.id)}
              onEdit={() => onEdit(deck)}
              onView={() => onView(deck)}
              onSelect={() => onSelectDeck(deck.id)}
              onPlay={() => {
                onSelectDeck(deck.id);
                onPlay();
              }}
              onDuplicate={() => onDuplicate(deck)}
              onDelete={() => onDelete(deck)}
              signedIn={signedIn}
              publication={publications.get(deck.id)}
              onPublishAction={(mode) => onPublishAction(deck, mode)}
              onTest={() => onTest(deck)}
              onMoveToFolder={onMoveToFolder ? () => onMoveToFolder(deck) : undefined}
              layout={layout}
              performance={performance}
            />
          ))}
        </div>
      </div>
    </>
  );
}

type DeckListRowParams = {
  deck: DeckListing;
  active: boolean;
  favorite: boolean;
  onEdit: () => void;
  onView: () => void;
  onSelect: () => void;
  onPlay: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  signedIn: boolean;
  publication: CommunityPublication | undefined;
  onPublishAction: (mode: PublishMode) => void;
  onTest: () => void;
  onMoveToFolder?: () => void;
  layout: DeckListLayout;
  performance: SavedDeckPerformance | undefined;
};

function DeckListRow({
  deck,
  active,
  favorite,
  onEdit,
  onView,
  onSelect,
  onPlay,
  onDuplicate,
  onDelete,
  signedIn,
  publication,
  onPublishAction,
  onTest,
  onMoveToFolder,
  layout,
  performance,
}: DeckListRowParams) {
  const compact = layout === DeckListLayout.CARDS.value;
  const showPerformance = layout === DeckListLayout.PERFORMANCE.value;
  const getCardName = useTranslatedCardName();
  const { t } = useTranslation();
  const { legal, banViolations, pairViolations } = deckLegality(deck, { format: deck.format });
  const colors = deckColors(deck);
  const colorDots = (
    <span
      className="deck-list-row__swatches"
      role="img"
      aria-label={t("redesign.decks.list.colors", { colors: colors.join(", ") })}
    >
      {colors.map((color) => (
        <ColorDot key={color} color={color} size={10} />
      ))}
    </span>
  );
  const blurb = deckBlurbLabel(t, deck.blurb);
  const moderation = publication?.status === "hidden" ? publication.moderation : undefined;
  const reviewPending = moderation?.reviewRequestedAt != null;
  const showFinishHint = !legal && banViolations.length === 0 && pairViolations.length === 0;
  const label = (text: string) => (compact ? { "aria-label": text, title: text } : { children: text });

  return (
    <div className={`deck-list-table__row deck-list-row${active ? " is-active" : ""}`} role="row">
      <div className="deck-list-row__deck" role="cell">
        <span className="deck-list-row__cover">
          <CoverThumb
            key={displayCoverCard(deck)}
            coverCardId={displayCoverCard(deck)}
            artId={displayCoverArt(deck)}
            sigilColor={deck.color}
            sigilSize={28}
            objectPosition={compact ? "50% 18%" : undefined}
          />
        </span>
        <div className="deck-list-row__identity">
          <div className="deck-list-row__name">
            {showPerformance ? colorDots : null}
            <button
              type="button"
              className="deck-list-row__favorite"
              aria-label={t("redesign.decks.list.favorite")}
              aria-pressed={favorite}
              title={favorite ? t("redesign.decks.list.unfavorite") : t("redesign.decks.list.favorite")}
              onClick={() => setDeckFavorite({ deckId: deck.id, favorite: !favorite })}
            >
              {favorite ? <Icons.Star size={18} /> : <Icons.StarOutline size={18} />}
            </button>
            <h3 className="deck-list-row__title">{deck.name}</h3>
          </div>
          <div className="deck-list-row__meta">
            {showPerformance && legal ? (
              <span className="deck-performance-counts">
                {t("common.cards", { count: deck.mainDeck.length })} ·{" "}
                {deck.eggDeck.length === 1
                  ? t("deck.performance.oneEgg")
                  : t("deck.performance.eggs", { count: deck.eggDeck.length })}
              </span>
            ) : (
              <span className="deck-list-row__counts">
                <span data-complete={deck.mainDeck.length === MAIN_TARGET}>
                  {t("deck.main")} {deck.mainDeck.length}/{MAIN_TARGET}
                </span>
                <span aria-hidden="true">·</span>
                <span data-complete={deck.eggDeck.length === EGG_TARGET}>
                  {t("deck.egg")} {deck.eggDeck.length}/{EGG_TARGET}
                </span>
              </span>
            )}
            {active ? (
              <Badge tone="primary">
                <Icons.Check size={12} />
                {t("deck.active")}
              </Badge>
            ) : null}
            {!showPerformance || !legal ? (
              <Badge tone={legal ? "success" : "neutral"}>
                {legal ? t("redesign.decks.list.legal") : t("redesign.decks.list.draft")}
              </Badge>
            ) : null}
            {deck.format && deck.format !== "standard" ? <Badge>{deckFormatLabel(deck.format, t)}</Badge> : null}
            {deckHasBetaCards(deck) ? <Badge tone="primary">{t("beta.tag")}</Badge> : null}
            {reviewPending ? (
              <Badge tone="warning" className="deck-list-row__visibility">
                <Icons.Clock size={12} />
                {t("community.moderation.reviewRequestedBadge")}
              </Badge>
            ) : publication?.status === "hidden" ? (
              <Badge tone="danger" className="deck-list-row__visibility">
                <Icons.Flag size={12} />
                {t("community.moderation.hiddenOwnerBadge")}
              </Badge>
            ) : publication ? (
              <Badge tone="primary" className="deck-list-row__visibility">
                {showPerformance ? <Icons.Globe size={12} /> : <Icons.Users size={12} />}
                {t("community.publish.public")}
                <Icons.Heart size={12} />
                {publication.likeCount}
              </Badge>
            ) : signedIn ? (
              <Badge className="deck-list-row__visibility">
                {showPerformance ? <Icons.Lock size={12} /> : null}
                {t("community.publish.private")}
              </Badge>
            ) : null}
            {onMoveToFolder && !showPerformance ? (
              <button
                type="button"
                className="deck-list-row__folder"
                data-empty={deck.folder ? undefined : ""}
                title={t("deck.folderMove")}
                aria-label={deck.folder ? `${t("deck.folderMove")}: ${deck.folder}` : t("deck.folderAdd")}
                onClick={onMoveToFolder}
              >
                <Icons.Folder size={12} />
                {deck.folder ?? t("deck.folderAdd")}
              </button>
            ) : deck.folder ? (
              <Badge>
                <Icons.Folder size={12} />
                {deck.folder}
              </Badge>
            ) : null}
          </div>
          {publication?.status === "hidden" ? (
            <p className="deck-list-row__blurb">
              {moderation?.reason
                ? t("community.moderation.hiddenReason", { reason: t(`community.report.reason.${moderation.reason}`) })
                : t("community.moderation.hiddenOwnerNote")}{" "}
              {t(reviewPending ? "community.moderation.reviewPendingNote" : "community.moderation.ownerFixHint")}
            </p>
          ) : publication?.outdated ? (
            <p className="deck-list-row__blurb">{t("community.publish.outdated")}</p>
          ) : null}
          {moderation?.note ? (
            <p className="deck-list-row__blurb">{t("community.moderation.ownerNote", { note: moderation.note })}</p>
          ) : null}
          {blurb && !showPerformance ? <p className="deck-list-row__blurb">{blurb}</p> : null}
          {showFinishHint ? <p className="deck-list-row__hint">{t("deck.finishToUse")}</p> : null}
          {layout === DeckListLayout.DETAILED.value ? (
            <div className="deck-list-row__summary">
              <DeckTypeBreakdown main={toCountMap(deck.mainDeck)} egg={toCountMap(deck.eggDeck)} />
            </div>
          ) : null}
          {banViolations.length > 0 ? (
            <p className="deck-list-row__violation">
              {banViolations.map(([id]) => (
                <span key={id}>
                  {getCardName(id)} ({formatRestrictionLabel(id, deckFormat(deck.format))}){" "}
                </span>
              ))}
            </p>
          ) : null}
          {pairViolations.length > 0 ? (
            <div className="deck-list-row__violation deck-list-row__violation--pair">
              <strong>{t("deck.pairTitle")}</strong>
              {pairViolations.map(([a, b]) => (
                <div key={`${a}-${b}`}>
                  {t("deck.pairRow", {
                    a: getCardName(a),
                    b: getCardName(b),
                  })}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      {showPerformance ? (
        <>
          <DeckPerformanceSummary record={performance?.get(deck.id)} loaded={performance !== undefined} />
          <DeckPerformanceActions
            deck={deck}
            active={active}
            legal={legal}
            signedIn={signedIn}
            onEdit={onEdit}
            onView={onView}
            onSelect={onSelect}
            onPlay={onPlay}
            onTest={onTest}
            onDuplicate={onDuplicate}
            onDelete={onDelete}
            onMoveToFolder={onMoveToFolder}
          >
            {signedIn ? (
              <DeckPublishActions
                deck={deck}
                publication={publication}
                compact={false}
                menuItem
                onAction={onPublishAction}
              />
            ) : null}
          </DeckPerformanceActions>
        </>
      ) : (
        <>
          <div className="deck-list-row__colors" role="cell">
            {colorDots}
          </div>
          <div className="deck-list-row__actions" role="cell">
            {legal && !active ? (
              <Button
                size="sm"
                variant="ghost"
                className="deck-list-row__activate"
                icon={compact ? Icons.Check : undefined}
                onClick={onSelect}
                {...label(t("deck.setActive"))}
              />
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              icon={Icons.Eye}
              aria-label={t("lobby.viewList")}
              title={t("lobby.viewList")}
              onClick={onView}
            />
            <Button
              size="sm"
              variant={legal ? "secondary" : "primary"}
              className="deck-list-row__main-action"
              icon={Icons.Pencil}
              onClick={onEdit}
            >
              {t("common.edit")}
            </Button>
            {legal ? (
              <Button size="sm" className="deck-list-row__main-action" icon={Icons.Swords} onClick={onPlay}>
                {t("common.play")}
              </Button>
            ) : null}
            {signedIn && legal ? (
              <Button
                size="sm"
                variant="ghost"
                icon={Icons.Bot}
                aria-label={t("deckMatchup.openLabel", { name: deck.name })}
                title={compact ? t("deckMatchup.open") : undefined}
                onClick={onTest}
              >
                {compact ? null : t("deckMatchup.open")}
              </Button>
            ) : null}
            {signedIn ? (
              <DeckPublishActions deck={deck} publication={publication} compact={compact} onAction={onPublishAction} />
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              icon={Icons.Copy}
              aria-label={t("deck.duplicate")}
              title={t("deck.duplicate")}
              onClick={onDuplicate}
            />
            <DeckImageButton deck={deck} size="sm" variant="ghost" iconOnly label={t("common.export")} />
            <Button
              size="sm"
              variant="ghost"
              className="deck-list-row__delete"
              icon={Icons.Trash}
              aria-label={t("deck.delete")}
              title={t("deck.delete")}
              onClick={onDelete}
            />
          </div>
        </>
      )}
    </div>
  );
}

type PublishActionParams = { mode: PublishMode; icon: IconComponent; text: string };

type DeckPublishActionsParams = {
  deck: DeckListing;
  publication: CommunityPublication | undefined;
  compact: boolean;
  menuItem?: boolean;
  onAction: (mode: PublishMode) => void;
};

function DeckPublishActions({ deck, publication, compact, menuItem, onAction }: DeckPublishActionsParams) {
  const { t } = useTranslation();
  const label = (text: string) => (compact ? { "aria-label": text, title: text } : { children: text });
  const publicationLabel = (text: string) => {
    if (compact) return label(text);
    const labels = [t("community.publish.action"), t("community.publish.unpublish")];
    return {
      children: (
        <span className="deck-list-row__publication-label">
          {labels.map((option) => (
            <span key={option} aria-hidden={option === text ? undefined : true}>
              {option}
            </span>
          ))}
        </span>
      ),
    };
  };
  function renderAction({ mode, icon: Icon, text }: PublishActionParams) {
    if (menuItem) {
      return (
        <DropdownMenu.Item onSelect={() => onAction(mode)}>
          <Icon size={16} />
          {text}
        </DropdownMenu.Item>
      );
    }
    const props = mode === "publish" || mode === "unpublish" ? publicationLabel(text) : label(text);
    return <Button size="sm" variant="ghost" icon={Icon} onClick={() => onAction(mode)} {...props} />;
  }
  const legal = deckLegality(deck).legal;
  if (publication?.status === "hidden") {
    if (publication.moderation?.reviewRequestedAt != null || !legal) {
      return null;
    }
    return renderAction({ mode: "review", icon: Icons.Send, text: t("community.review.action") });
  }
  if (publication) {
    return (
      <>
        {publication.outdated && legal
          ? renderAction({ mode: "update", icon: Icons.Users, text: t("community.publish.update") })
          : null}
        {renderAction({ mode: "unpublish", icon: Icons.Lock, text: t("community.publish.unpublish") })}
      </>
    );
  }
  if (!legal) {
    return null;
  }
  return renderAction({ mode: "publish", icon: Icons.Users, text: t("community.publish.action") });
}
