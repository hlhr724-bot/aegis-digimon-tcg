import { useBotPreview } from "@/customCards/lab/workspace/useBotPreview";
import { canAddCustomCard } from "@aegis/shared/customCards/canAddCustomCard";
import { useCallback, useEffect, useRef, useState } from "react";
import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import type { CustomShowcaseDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import type { CustomKeyword } from "@aegis/shared/customCards/CustomKeywordContracts";
import type { CustomSetCard, OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { formatCustomCardDisplayId } from "@aegis/shared/customCards/formatCustomCardDisplayId";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { useDraftCustomBuild } from "@/customCards/builds/useDraftCustomBuild";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { leaveGuard } from "@/customCards/editor/leave/leaveGuard";
import { ConfirmDialog } from "@/customCards/lab/shared/ConfirmDialog";
import { LabTabs } from "@/customCards/lab/shared/LabTabs";
import { CardImagesDialog } from "@/customCards/lab/workspace/CardImagesDialog";
import { emptyPasteCardsDraft } from "@/customCards/lab/workspace/emptyPasteCardsDraft";
import { getNextVersion } from "@/customCards/lab/workspace/getNextVersion";
import { PasteCardsDialog } from "@/customCards/lab/workspace/PasteCardsDialog";
import { PublishDialog } from "@/customCards/lab/workspace/PublishDialog";
import { SetSharing } from "@/customCards/lab/workspace/SetSharing";
import { WorkspaceAbout } from "@/customCards/lab/workspace/WorkspaceAbout";
import { WorkspaceCards } from "@/customCards/lab/workspace/WorkspaceCards";
import { WorkspaceDecks } from "@/customCards/lab/workspace/WorkspaceDecks";
import { WorkspaceDialog } from "@/customCards/lab/workspace/WorkspaceDialog";
import { WorkspaceHeader } from "@/customCards/lab/workspace/WorkspaceHeader";
import { WorkspaceKeywords } from "@/customCards/lab/workspace/WorkspaceKeywords";
import { WorkspaceTab } from "@/customCards/lab/workspace/WorkspaceTab";
import { WorkspaceVersions } from "@/customCards/lab/workspace/WorkspaceVersions";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import { SuccessToast } from "@/design/SuccessToast";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/workspace.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  set: OwnCustomSet;
  onChanged: (set: OwnCustomSet) => void;
  onReload: () => Promise<void>;
};

type AddedCards = { set: OwnCustomSet; count: number; remainingText: string };
type Deletion =
  | { kind: "card"; card: CustomSetCard }
  | { kind: "deck"; deck: CustomShowcaseDeck }
  | { kind: "keyword"; keyword: CustomKeyword }
  | { kind: "set" };

export function SetWorkspace({ set, navigate, onChanged, onReload }: Props) {
  const { t } = useTranslation();
  const customBuild = useDraftCustomBuild(set);
  const panelRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<WorkspaceTab>(WorkspaceTab.CARDS.value);
  const [dialog, setDialog] = useState<WorkspaceDialog>();
  const [pasteDraft, setPasteDraft] = useState(emptyPasteCardsDraft);
  const [deletion, setDeletion] = useState<Deletion>();
  const [firstAddedIndex, setFirstAddedIndex] = useState<number>();
  const addedFocusIndex = useRef<number>(undefined);
  const [message, setMessage] = useState<string>();
  const dismissMessage = useCallback(() => setMessage(undefined), []);
  const { isTesting, testWithBot, feedback } = useBotPreview({ set, navigate });
  const { setId, setCode, name, cards, showcaseDecks, keywords, builds, moderation } = set;
  const isBlocked = moderation.state === CustomSetModerationState.BLOCKED.value;
  const publishedCount = builds.filter(({ kind }) => kind === CustomBuildKind.PUBLISHED.value).length;
  const openPublish = () => setDialog(WorkspaceDialog.PUBLISH.value);
  const openCardImages = () => setDialog(WorkspaceDialog.CARD_IMAGES.value);
  const openShare = () => setDialog(WorkspaceDialog.SHARE.value);
  const closeDialog = () => setDialog(undefined);
  const cancelDeletion = () => setDeletion(undefined);

  useEffect(() => {
    if (dialog === undefined && addedFocusIndex.current !== undefined) {
      panelRef.current?.querySelectorAll<HTMLElement>(".cc-card-tile__open")[addedFocusIndex.current]?.focus();
      addedFocusIndex.current = undefined;
    }
  }, [dialog]);

  function showAddedCards({ set: changedSet, count, remainingText }: AddedCards) {
    onChanged(changedSet);
    setPasteDraft({ ...emptyPasteCardsDraft, text: remainingText });
    addedFocusIndex.current = changedSet.cards.length - count;
    setFirstAddedIndex(addedFocusIndex.current);
    setMessage(t("cardLab.pasteCards.added", { count }));
    openCardImages();
  }

  function finishCardImages(madeCount: number) {
    setMessage(t("cardLab.cardImages.done", { count: madeCount }));
    closeDialog();
  }

  async function finishDeletion(deletedName: string) {
    await onReload();
    setMessage(t("cardLab.workspace.deleted", { name: deletedName }));
    panelRef.current?.focus();
    cancelDeletion();
  }

  function renderDeletion(pending: Deletion) {
    if (pending.kind === "card") {
      const { cardNumber, facts } = pending.card;
      const cardName = facts.name || t("customCards.name.unnamedCard");
      return (
        <ConfirmDialog
          title={t("cardLab.workspace.deleteCardTitle", { name: cardName })}
          body={t("cardLab.workspace.deleteCardBody", { number: formatCustomCardDisplayId({ setCode, cardNumber }) })}
          confirmLabel={t("cardLab.workspace.deleteCard")}
          cancelLabel={t("cardLab.workspace.keepCard")}
          onClose={cancelDeletion}
          onConfirm={async () => {
            await customCardsApi.deleteCard({
              setId,
              cardNumber,
              request: { expectedUpdatedAt: pending.card.updatedAt },
            });
            await finishDeletion(cardName);
          }}
        />
      );
    }
    if (pending.kind === "deck") {
      const { deckId, name: deckName } = pending.deck;
      return (
        <ConfirmDialog
          title={t("cardLab.workspace.deleteCardTitle", { name: deckName })}
          body={t("cardLab.workspace.deleteDeckBody")}
          confirmLabel={t("cardLab.workspace.deleteDeck")}
          cancelLabel={t("cardLab.workspace.keepDeck")}
          onClose={cancelDeletion}
          onConfirm={async () => {
            await customCardsApi.deleteShowcaseDeck({ setId, deckId });
            await finishDeletion(deckName);
          }}
        />
      );
    }
    if (pending.kind === "keyword") {
      const { keywordId, name: keywordName } = pending.keyword;
      return (
        <ConfirmDialog
          title={t("cardLab.workspace.deleteCardTitle", { name: keywordName })}
          body={t("cardLab.keywords.deleteBody")}
          confirmLabel={t("cardLab.keywords.delete")}
          cancelLabel={t("cardLab.keywords.keep")}
          onClose={cancelDeletion}
          onConfirm={async () => {
            await customCardsApi.deleteKeyword({ setId, keywordId });
            await finishDeletion(keywordName);
          }}
        />
      );
    }
    return (
      <ConfirmDialog
        title={t("cardLab.workspace.deleteCardTitle", { name })}
        body={t("cardLab.workspace.deleteSetBody")}
        confirmLabel={t("cardLab.workspace.deleteSet")}
        cancelLabel={t("cardLab.workspace.keepSet")}
        onClose={cancelDeletion}
        onConfirm={async () => {
          await customCardsApi.deleteSet({ setId });
          leaveGuard.set(undefined);
          navigate(customCardsRoutes.cardLab());
        }}
      />
    );
  }

  if (!customBuild) {
    return null;
  }

  return (
    <>
      <WorkspaceHeader
        set={set}
        isLocked={isBlocked}
        isTesting={isTesting}
        onTest={testWithBot}
        onShare={openShare}
        onPublish={openPublish}
      />
      {feedback}
      {isBlocked ? (
        <Alert tone="danger" title={t("cardLab.workspace.blockedTitle")}>
          <p>{t("cardLab.workspace.blockedBody")}</p>
          {moderation.note ? <p>{t("cardLab.workspace.staffNote", { note: moderation.note })}</p> : null}
        </Alert>
      ) : null}
      <LabTabs
        label={name}
        value={tab}
        onChange={setTab}
        tabs={[
          { value: WorkspaceTab.CARDS.value, label: t("cardLab.set.tabCards"), count: cards.length },
          { value: WorkspaceTab.DECKS.value, label: t("cardLab.set.tabDecks"), count: showcaseDecks.length },
          { value: WorkspaceTab.KEYWORDS.value, label: t("cardLab.keywords.tab"), count: keywords.length },
          { value: WorkspaceTab.VERSIONS.value, label: t("cardLab.set.tabVersions"), count: publishedCount },
          { value: WorkspaceTab.ABOUT.value, label: t("cardLab.workspace.about") },
        ]}
      />
      <div className="cc-workspace-panel" ref={panelRef} tabIndex={-1}>
        {tab === WorkspaceTab.CARDS.value ? (
          <WorkspaceCards
            key={firstAddedIndex}
            set={set}
            customBuild={customBuild}
            navigate={navigate}
            onDelete={(card) => setDeletion({ kind: "card", card })}
            onMakeImages={openCardImages}
            onPasteCards={() => setDialog(WorkspaceDialog.PASTE_CARDS.value)}
            onSeeProblems={openPublish}
          />
        ) : null}
        {tab === WorkspaceTab.DECKS.value ? (
          <WorkspaceDecks
            set={set}
            customBuild={customBuild}
            navigate={navigate}
            onDelete={(deck) => setDeletion({ kind: "deck", deck })}
          />
        ) : null}
        {tab === WorkspaceTab.VERSIONS.value ? <WorkspaceVersions set={set} /> : null}
        <div hidden={tab !== WorkspaceTab.KEYWORDS.value}>
          <WorkspaceKeywords
            set={set}
            navigate={navigate}
            onChanged={onChanged}
            onSaved={() => setMessage(t("customCards.status.saved"))}
            onDelete={(keyword) => setDeletion({ kind: "keyword", keyword })}
            onShow={() => setTab(WorkspaceTab.KEYWORDS.value)}
          />
        </div>
        <div hidden={tab !== WorkspaceTab.ABOUT.value}>
          <WorkspaceAbout
            set={set}
            customBuild={customBuild}
            navigate={navigate}
            isLeaveGuarded={dialog !== WorkspaceDialog.CARD_IMAGES.value}
            onChanged={onChanged}
            onSaved={() => setMessage(t("customCards.status.saved"))}
            onReload={onReload}
            onDelete={() => setDeletion({ kind: "set" })}
            onShow={() => setTab(WorkspaceTab.ABOUT.value)}
          />
        </div>
      </div>
      {isBlocked || cards.length === 0 || tab === WorkspaceTab.ABOUT.value ? null : (
        <div className="cc-workspace-bar">
          {tab === WorkspaceTab.CARDS.value && canAddCustomCard(set) ? (
            <Button
              variant="secondary"
              icon={Icons.Plus}
              onClick={() => navigate(customCardsRoutes.newCard({ setId }))}
            >
              {t("cardLab.workspace.addCard")}
            </Button>
          ) : null}
          <Button icon={Icons.Upload} onClick={openPublish}>
            {t("cardLab.workspace.publish", { version: getNextVersion(set) })}
          </Button>
        </div>
      )}
      {dialog === WorkspaceDialog.PASTE_CARDS.value ? (
        <PasteCardsDialog
          set={set}
          initialDraft={pasteDraft}
          onAdded={showAddedCards}
          onClose={(draft) => {
            setPasteDraft(draft);
            closeDialog();
          }}
        />
      ) : null}
      {dialog === WorkspaceDialog.CARD_IMAGES.value ? (
        <CardImagesDialog
          set={set}
          navigate={navigate}
          onReload={onReload}
          onFinished={finishCardImages}
          onClose={closeDialog}
        />
      ) : null}
      {dialog === WorkspaceDialog.PUBLISH.value ? (
        <PublishDialog set={set} navigate={navigate} onChanged={onChanged} onReload={onReload} onClose={closeDialog} />
      ) : null}
      {dialog === WorkspaceDialog.SHARE.value ? (
        <SheetDialog eyebrow={name} title={t("cardLab.share.title")} onClose={closeDialog}>
          <SetSharing set={set} onChanged={onChanged} onReload={onReload} />
        </SheetDialog>
      ) : null}
      {deletion ? renderDeletion(deletion) : null}
      {message ? <SuccessToast message={message} onDismiss={dismissMessage} /> : null}
    </>
  );
}
