import { useRef, type Ref } from "react";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomDeckStatus } from "@aegis/shared/customCards/CustomDeckContracts";
import { formatCustomDeckEntry } from "@aegis/shared/customCards/formatCustomDeckEntry";
import { DeckReadiness } from "@/customCards/components/DeckReadiness";
import type { CustomDeckSet } from "@/customCards/deck/CustomDeckSet";
import { DeckCardRow } from "@/customCards/deck/DeckCardRow";
import { DeckCounts } from "@/customCards/deck/DeckCounts";
import { getDeckAddProblem } from "@/customCards/deck/getDeckAddProblem";
import { getDeckEntry } from "@/customCards/deck/getDeckEntry";
import { getPlayBlock } from "@/customCards/deck/getPlayBlock";
import type { useCustomDeckContents } from "@/customCards/deck/useCustomDeckContents";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { Icons } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import type { DeckRoom } from "@/customCards/navigation/CustomCardsRoute";
import { useTranslation } from "@/i18n/useTranslation";
import { deckSections } from "@/screens/deckSections";

type Props = {
  editor: ReturnType<typeof useCustomDeckContents>;
  set: CustomDeckSet;
  status: CustomDeckStatus;
  hidden: boolean;
  sectionRef: Ref<HTMLElement>;
  isSaved: boolean;
  isSaving: boolean;
  saveError: unknown;
  onSave: () => void;
  onPlay?: () => void;
  room?: DeckRoom;
  onDelete?: () => void;
  onBackToCards?: () => void;
  onExplain: () => void;
  onOpenCard: (cardId: string) => void;
};

export function DeckPanel({
  editor,
  set,
  status,
  hidden,
  sectionRef,
  isSaved,
  isSaving,
  saveError,
  onSave,
  onPlay,
  room,
  onDelete,
  onBackToCards,
  onExplain,
  onOpenCard,
}: Props) {
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);
  const { name, setName, contents, deck, counts, addCard, removeEntry } = editor;
  const sections = deckSections(deck, t);
  const missingEntries = deck.missingCardNumbers.map(formatCustomDeckEntry);
  const blocksAutomaticPlay = status.playModes.length > 0 && status.counts.manual > 0;
  const playNote = room ? t("customCards.join.roomCode", { code: room.code }) : t("customDeck.panel.playNext");
  const playBlock =
    getPlayBlock({ deck, status, t }) ??
    (room && !status.playModes.includes(room.mode) ? t("customCards.join.noDeckTitle") : undefined);
  let saveLabel = t(isSaved ? "customCards.status.saved" : "customCards.action.save");
  if (isSaving) {
    saveLabel = t("customCards.status.saving");
  }

  function removeCopy(cardId: string) {
    if (counts[cardId] === 1) {
      listRef.current?.focus();
    }
    removeEntry({ entry: getDeckEntry(cardId) });
  }

  function removeMissing(entry: string) {
    listRef.current?.focus();
    removeEntry({ entry, copies: [...contents.mainDeck, ...contents.eggDeck].length });
  }

  return (
    <section
      ref={sectionRef}
      className="cc-deck__panel"
      aria-label={t("customDeck.panel.label")}
      tabIndex={-1}
      hidden={hidden}
    >
      <div className="cc-deck-panel__top">
        {onBackToCards ? (
          <Button
            className="cc-deck-panel__back"
            variant="secondary"
            size="sm"
            icon={Icons.ChevronLeft}
            onClick={onBackToCards}
          >
            {t("customDeck.panel.back")}
          </Button>
        ) : null}
        <div className="cc-deck-panel__name">
          <input
            aria-label={t("customDeck.panel.name")}
            value={name}
            maxLength={customCardLimits.deckNameMaxLength}
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
          />
          {onDelete ? (
            <IconButton variant="ghost" label={t("customDeck.delete.action")} onClick={onDelete}>
              <Icons.Trash size={18} />
            </IconButton>
          ) : null}
        </div>
        <DeckCounts deck={deck} />
        <DeckReadiness deck={deck} customBuild={set.customBuild} detail onExplain={onExplain} />
      </div>
      <div
        ref={listRef}
        className="cc-deck-panel__list"
        role="group"
        aria-label={t("customDeck.panel.cards")}
        tabIndex={-1}
      >
        {missingEntries.length > 0 ? (
          <section>
            <h3>{t("customDeck.panel.missing")}</h3>
            <ul>
              {missingEntries.map((entry) => (
                <li key={entry} className="cc-deck-missing">
                  <code>{entry}</code>
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={t("customDeck.panel.removeMissing", { entry })}
                    onClick={() => removeMissing(entry)}
                  >
                    {t("customCards.action.remove")}
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {sections.map(({ id, label, entries }) => (
          <section key={id}>
            <h3>{label}</h3>
            <ul>
              {entries.map(({ cardId, count }) => (
                <DeckCardRow
                  key={cardId}
                  cardId={cardId}
                  count={count}
                  set={set}
                  blocksAutomaticPlay={blocksAutomaticPlay}
                  addDisabled={getDeckAddProblem({ cardId, deck }) !== undefined}
                  onAdd={() => addCard(cardId)}
                  onRemove={() => removeCopy(cardId)}
                  onOpen={() => onOpenCard(cardId)}
                />
              ))}
            </ul>
          </section>
        ))}
        {sections.length === 0 && missingEntries.length === 0 ? (
          <p className="cc-deck-panel__empty">{t("customDeck.panel.empty")}</p>
        ) : null}
      </div>
      <footer className="cc-deck-panel__foot">
        <p className="cc-deck-legality">
          <Icons.Info size={16} />
          <span>{t("customCards.notice.onlyCustom")}</span>
        </p>
        <ActionError error={saveError} />
        <div className="cc-deck-panel__actions">
          <Button variant={onPlay ? "secondary" : "primary"} disabled={isSaved || isSaving} onClick={onSave}>
            {saveLabel}
          </Button>
          {onPlay ? (
            <Button icon={Icons.Swords} disabled={playBlock !== undefined || isSaving} onClick={onPlay}>
              {t("customCards.action.play")}
            </Button>
          ) : null}
        </div>
        <p className="cc-deck-panel__note" role="status">
          {onPlay ? (playBlock ?? playNote) : t("customDeck.panel.showcaseNote")}
        </p>
      </footer>
    </section>
  );
}
