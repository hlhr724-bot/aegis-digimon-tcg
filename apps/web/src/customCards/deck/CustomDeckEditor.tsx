import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CustomDeckContents } from "@aegis/shared/customCards/CustomDeckContracts";
import { getCustomDeckStatus } from "@aegis/shared/customCards/getCustomDeckStatus";
import { CustomCardZoomDialog } from "@/customCards/components/CustomCardZoomDialog";
import type { CustomDeckSet } from "@/customCards/deck/CustomDeckSet";
import { DeckAddProblem } from "@/customCards/deck/DeckAddProblem";
import { DeckDock } from "@/customCards/deck/DeckDock";
import { DeckNotice } from "@/customCards/deck/DeckNotice";
import { DeckPanel } from "@/customCards/deck/DeckPanel";
import { DeckPool } from "@/customCards/deck/DeckPool";
import { DeckReadinessDialog } from "@/customCards/deck/DeckReadinessDialog";
import { getDeckEntry } from "@/customCards/deck/getDeckEntry";
import { useCustomDeckContents } from "@/customCards/deck/useCustomDeckContents";
import { ConfirmDialog } from "@/customCards/lab/shared/ConfirmDialog";
import { useAction } from "@/customCards/lab/shared/useAction";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { LeaveDialog } from "@/customCards/editor/leave/LeaveDialog";
import { leaveGuard } from "@/customCards/editor/leave/leaveGuard";
import { useLeaveGuard } from "@/customCards/editor/leave/useLeaveGuard";
import { useMediaQuery } from "@/design/useMediaQuery";
import type { TranslationKey } from "@/i18n/translationTypes";
import type { DeckRoom } from "@/customCards/navigation/CustomCardsRoute";
import { useTranslation } from "@/i18n/useTranslation";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  set: CustomDeckSet;
  savedContents?: CustomDeckContents;
  onSave: (contents: CustomDeckContents) => Promise<unknown>;
  onFirstSave: () => void;
  room?: DeckRoom;
  onDelete: () => Promise<void>;
  onPlay?: () => void;
};

const ADD_PROBLEM_KEYS: Record<DeckAddProblem, TranslationKey> = {
  [DeckAddProblem.COPY_LIMIT.value]: "customDeck.limit.copies",
  [DeckAddProblem.FORBIDDEN_PAIR.value]: "customDeck.limit.pair",
  [DeckAddProblem.MAIN_DECK_FULL.value]: "customDeck.limit.main",
  [DeckAddProblem.EGG_DECK_FULL.value]: "customDeck.limit.eggs",
};

function getContentsKey({ name, mainDeck, eggDeck }: CustomDeckContents): string {
  return JSON.stringify([name, [...mainDeck].sort(), [...eggDeck].sort()]);
}

export function CustomDeckEditor({ set, savedContents, navigate, onSave, onFirstSave, onDelete, onPlay, room }: Props) {
  const { t } = useTranslation();
  const isNarrow = useMediaQuery("(width < 960px)");
  const editor = useCustomDeckContents({
    initialContents: savedContents ?? { name: t("customDeck.newDeck"), mainDeck: [], eggDeck: [] },
    set,
    unnamedDeck: t("deck.untitled"),
  });
  const { contents, deck, counts } = editor;
  const contentsKey = getContentsKey(contents);
  const [savedKey, setSavedKey] = useState(() => savedContents && getContentsKey(savedContents));
  const [initialKey] = useState(contentsKey);
  const { isAsking, leave, stay } = useLeaveGuard({ isDirty: contentsKey !== (savedKey ?? initialKey), navigate });
  const currentKey = useRef<string>(undefined);
  const { isPending, error, run } = useAction();
  const [isDeckOpen, setIsDeckOpen] = useState(false);
  const [isExplaining, setIsExplaining] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [zoomedCardId, setZoomedCardId] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const dismissNotice = useCallback(() => setNotice(undefined), []);
  const poolRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const shouldMoveFocus = useRef(false);
  const status = useMemo(() => getCustomDeckStatus({ deck, customBuild: set.customBuild }), [deck, set]);

  useEffect(() => {
    currentKey.current = contentsKey;
    return () => {
      currentKey.current = undefined;
    };
  }, [contentsKey]);

  useLayoutEffect(() => {
    if (shouldMoveFocus.current) {
      shouldMoveFocus.current = false;
      (isDeckOpen ? panelRef : poolRef).current?.focus();
    }
  }, [isDeckOpen]);

  function showDeck(isOpen: boolean) {
    shouldMoveFocus.current = true;
    setIsDeckOpen(isOpen);
  }

  function addFromPool(cardId: string) {
    const problem = editor.addCard(cardId);
    setNotice(problem && t(ADD_PROBLEM_KEYS[problem]));
  }

  function save(onDone?: () => void) {
    return run(async () => {
      if (savedKey !== contentsKey) {
        await onSave(contents);
        setSavedKey(contentsKey);
      }
      if (onDone && currentKey.current === contentsKey) {
        leaveGuard.set(undefined);
        onDone();
      }
    });
  }

  function saveAndContinue() {
    if (room && status.playModes.includes(room.mode)) {
      return save(onPlay);
    }
    return save(savedContents === undefined ? onFirstSave : undefined);
  }

  return (
    <div className="cc-deck" data-view={isDeckOpen ? "deck" : "pool"}>
      <h1 className="aegis-sr-only">{contents.name}</h1>
      <DeckPool
        set={set}
        counts={counts}
        hidden={isNarrow && isDeckOpen}
        sectionRef={poolRef}
        onAdd={addFromPool}
        onRemove={(cardId) => editor.removeEntry({ entry: getDeckEntry(cardId) })}
        onOpen={setZoomedCardId}
      />
      <DeckPanel
        editor={editor}
        set={set}
        status={status}
        hidden={isNarrow && !isDeckOpen}
        sectionRef={panelRef}
        isSaved={savedKey === contentsKey}
        isSaving={isPending}
        saveError={error}
        room={room}
        onSave={() => void saveAndContinue()}
        onPlay={onPlay && (() => void save(onPlay))}
        onDelete={savedKey === undefined ? undefined : () => setIsDeleting(true)}
        onBackToCards={isNarrow ? () => showDeck(false) : undefined}
        onExplain={() => setIsExplaining(true)}
        onOpenCard={setZoomedCardId}
      />
      {isNarrow && !isDeckOpen ? (
        <DeckDock deck={deck} customBuild={set.customBuild} onOpen={() => showDeck(true)} />
      ) : null}
      {notice ? <DeckNotice message={notice} onDismiss={dismissNotice} /> : null}
      {isExplaining ? (
        <DeckReadinessDialog
          name={contents.name}
          deck={deck}
          status={status}
          customBuild={set.customBuild}
          counts={counts}
          onRemoveAll={(cardId) => editor.removeEntry({ entry: getDeckEntry(cardId), copies: counts[cardId] })}
          onOpenCard={setZoomedCardId}
          onClose={() => setIsExplaining(false)}
        />
      ) : null}
      {zoomedCardId ? <CustomCardZoomDialog cardId={zoomedCardId} onClose={() => setZoomedCardId(undefined)} /> : null}
      {isDeleting ? (
        <ConfirmDialog
          title={t("customDeck.delete.title", { name: contents.name })}
          body={t("customDeck.delete.body")}
          confirmLabel={t("customDeck.delete.action")}
          cancelLabel={t("customDeck.delete.keep")}
          onConfirm={onDelete}
          onClose={() => setIsDeleting(false)}
        />
      ) : null}
      {isAsking ? (
        <LeaveDialog isSaving={isPending} onStay={stay} onLeave={leave} onSave={() => void save(leave).then(stay)} />
      ) : null}
    </div>
  );
}
