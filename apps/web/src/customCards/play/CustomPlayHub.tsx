import { useCallback, useRef, useState, type ReactNode } from "react";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { EmptyState } from "@/customCards/components/EmptyState";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { useRequest } from "@/customCards/lab/shared/useRequest";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { CustomDeckPicker } from "@/customCards/play/CustomDeckPicker";
import type { CustomMatchOptions } from "@/customCards/play/CustomMatchSetup";
import { JoinRoomForm } from "@/customCards/play/JoinRoomForm";
import { getDeckPlayModes } from "@/customCards/play/getDeckPlayModes";
import { loadLobbyDecks, type LobbyDeck } from "@/customCards/play/loadLobbyDecks";
import { loadPlaySets } from "@/customCards/play/loadPlaySets";
import { PlayForm } from "@/customCards/play/PlayForm";
import { Alert, Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/play/customPlay.css";

type Props = CustomMatchOptions & {
  target: CustomPlayTarget;
  launchSlot?: HTMLElement | null;
  children?: ReactNode;
};

const SETS_PER_PAGE = 4;

type ChoiceParams = { decks: LobbyDeck[]; target: CustomPlayTarget };

function getInitialChoice({ decks, target }: ChoiceParams): LobbyDeck | undefined {
  const mode = target.mode ?? CustomPlayMode.QUEUE.value;
  const candidates = target.setId ? decks.filter(({ payload }) => payload.setId === target.setId) : decks;
  if (target.deckId !== undefined) {
    return candidates.find(
      ({ deckId, isShowcase }) => deckId === target.deckId && isShowcase === (target.isShowcase ?? false),
    );
  }
  return candidates.find(({ deck, payload }) => getDeckPlayModes({ deck, payload }).includes(mode)) ?? candidates[0];
}

export function CustomPlayHub({ target, launchSlot, signedIn, onSignIn, navigate, onStartMatch, children }: Props) {
  const { t } = useTranslation();
  const [initialTarget] = useState(target);
  const [limit, setLimit] = useState(SETS_PER_PAGE);
  const [selectedKey, setSelectedKey] = useState<string>();
  const picker = useRef<HTMLDivElement>(null);
  const loadLibrary = useCallback(() => loadPlaySets({ signedIn, target: initialTarget }), [signedIn, initialTarget]);
  const { value: library, error, reload } = useRequest(loadLibrary);
  const loadDecks = useCallback(
    async () => (library ? loadLobbyDecks({ library, target: initialTarget, limit }) : undefined),
    [library, initialTarget, limit],
  );
  const choices = useRequest(loadDecks);
  const decks = choices.value?.decks ?? [];
  const selected =
    selectedKey === undefined
      ? getInitialChoice({ decks, target: initialTarget })
      : decks.find(({ key }) => key === selectedKey);
  const isMissingDeck = !selected && (selectedKey !== undefined || initialTarget.deckId !== undefined);
  const room =
    target.mode === CustomPlayMode.PRIVATE_AUTOMATIC.value || target.mode === CustomPlayMode.PRIVATE_MANUAL.value;
  const hasMore = library && library.sets.length > limit;
  const noSets = library?.sets.length === 0;
  const deckSet = choices.value?.deckSet;
  const isTestingOwnSet =
    deckSet?.isOwn && initialTarget.setId === deckSet.setId && initialTarget.mode === CustomPlayMode.BOT.value;
  function getDeckRoute(setId: string) {
    return deckSet?.isDraft || isTestingOwnSet
      ? customCardsRoutes.showcaseDeck({ setId })
      : customCardsRoutes.newDeck({ setId, build: initialTarget.setId === setId ? initialTarget.build : undefined });
  }
  const failed = error || choices.error || choices.value?.failed;
  return (
    <>
      <section className="lobby-setup" aria-labelledby="lobby-setup-title">
        {children}
        {failed ? (
          <LoadFailure
            title={t("customCards.play.decksFailed")}
            error={error ?? choices.error}
            onRetry={() => void (error ? reload() : choices.reload())}
          />
        ) : null}
        {selected ? (
          <PlayForm
            key={selected.payload.setId}
            selectedDeck={selected}
            decks={decks}
            target={target}
            launchSlot={launchSlot}
            onChooseDeck={() => picker.current?.scrollIntoView({ block: "center" })}
            onStartMatch={onStartMatch}
          />
        ) : !choices.value && !failed ? (
          <LabSkeleton shape="rows" />
        ) : isMissingDeck && !failed ? (
          <Alert tone="danger">{t("customCards.error.deckNotFound")}</Alert>
        ) : deckSet || !failed ? (
          <EmptyState
            compact
            title={t(
              noSets
                ? signedIn
                  ? "customCards.play.noSetTitle"
                  : "customCards.play.signedOutTitle"
                : "customCards.play.noDeckTitle",
            )}
            body={t(
              noSets
                ? signedIn
                  ? "customCards.play.noSetBody"
                  : "customCards.play.signedOutBody"
                : "customCards.play.noDeckBody",
            )}
            actions={
              <>
                {signedIn && deckSet ? (
                  <LabLink route={getDeckRoute(deckSet.setId)} navigate={navigate}>
                    {t("customCards.action.buildDeck")}
                  </LabLink>
                ) : null}
                <LabLink route={customCardsRoutes.browseSets()} navigate={navigate}>
                  {t("customCards.name.browseSets")}
                </LabLink>
                <LabLink route={customCardsRoutes.cardLab()} navigate={navigate}>
                  {t("customCards.name.cardLab")}
                </LabLink>
              </>
            }
          />
        ) : null}
        {room ? <JoinRoomForm navigate={navigate} /> : null}
        {signedIn ? null : (
          <Button size="sm" variant="ghost" onClick={onSignIn}>
            {t("customCards.action.signIn")}
          </Button>
        )}
      </section>
      {decks.length > 0 ? (
        <div ref={picker}>
          <CustomDeckPicker decks={decks} selectedKey={selected?.key} onSelect={setSelectedKey} navigate={navigate} />
        </div>
      ) : null}
      {hasMore ? (
        <Button
          variant="secondary"
          disabled={choices.isLoading}
          onClick={() => setLimit((count) => count + SETS_PER_PAGE)}
        >
          {t("cardLab.browse.loadMore")}
        </Button>
      ) : null}
    </>
  );
}
