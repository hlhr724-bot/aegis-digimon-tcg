import { useCallback, useMemo, useRef, useState } from "react";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { CardColor } from "@aegis/shared/schema/enums";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { BuildDeckButton } from "@/customCards/lab/mine/BuildDeckButton";
import { CreateSetDialog } from "@/customCards/lab/mine/CreateSetDialog";
import { CustomDeckGroup } from "@/customCards/lab/mine/CustomDeckGroup";
import { groupDecksBySet } from "@/customCards/lab/mine/groupDecksBySet";
import { LibrarySetRow } from "@/customCards/lab/mine/LibrarySetRow";
import { OwnSetCard } from "@/customCards/lab/mine/OwnSetCard";
import { ConfirmDialog } from "@/customCards/lab/shared/ConfirmDialog";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { LabSection } from "@/customCards/lab/shared/LabSection";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { SetCover } from "@/customCards/lab/shared/SetCover";
import { useRequest } from "@/customCards/lab/shared/useRequest";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { SuccessToast } from "@/design/SuccessToast";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/mine/mySets.css";

type Props = Pick<CustomCardsScreenProps, "navigate">;

export function OwnLab({ navigate }: Props) {
  const { t } = useTranslation();
  const ownSets = useRequest(customCardsApi.listMySets);
  const library = useRequest(customCardsApi.listLibrary);
  const customDecks = useRequest(customCardsApi.listMyDecks);
  const [isCreating, setIsCreating] = useState(false);
  const [deckToDelete, setDeckToDelete] = useState<CustomDeck>();
  const [message, setMessage] = useState<string>();
  const dismissMessage = useCallback(() => setMessage(undefined), []);
  const libraryRef = useRef<HTMLElement>(null);
  const decksRef = useRef<HTMLElement>(null);

  const sets = ownSets.value?.sets;
  const added = library.value?.sets;
  const decks = customDecks.value?.decks;
  const { setsPerAccount, cardsPerSet } = customCardLimits;
  const identities = useMemo(
    () => new Map([...(sets ?? []), ...(added ?? []).map(({ set }) => set)].map((set) => [set.setId, set])),
    [sets, added],
  );
  const deckSets = [...identities.values()].filter(
    (set) => set.latestBuild && (!("moderation" in set) || set.moderation.state === CustomSetModerationState.OK.value),
  );
  const createButton = (
    <Button icon={Icons.Plus} aria-haspopup="dialog" onClick={() => setIsCreating(true)}>
      {t("cardLab.mine.create")}
    </Button>
  );
  const isLoadingSets = ownSets.isLoading || library.isLoading;
  const needsSet = sets && added && deckSets.length === 0;

  async function refreshLibrary(done: string) {
    await library.reload();
    setMessage(done);
    libraryRef.current?.focus();
  }

  async function deleteDeck({ deckId, name }: CustomDeck) {
    await customCardsApi.deleteDeck({ deckId });
    await customDecks.reload();
    setMessage(t("cardLab.mine.deckDeleted", { name }));
    decksRef.current?.focus();
    setDeckToDelete(undefined);
  }

  return (
    <>
      <header className="cc-my-sets__header">
        <h1>{t("customCards.name.cardLab")}</h1>
        {sets ? (
          <div className="cc-my-sets__quota">
            <span>{t("cardLab.mine.setsUsed")}</span>
            <b>
              {sets.length} / {setsPerAccount}
            </b>
            <span aria-hidden="true">
              {Array.from({ length: setsPerAccount }, (_, index) => (
                <i key={index} data-filled={index < sets.length || undefined} />
              ))}
            </span>
          </div>
        ) : null}
        {sets && sets.length > 0 && sets.length < setsPerAccount ? createButton : null}
      </header>
      <div className="cc-my-sets">
        {ownSets.error === undefined ? null : (
          <LoadFailure
            title={t("cardLab.mine.setsFailed")}
            error={ownSets.error}
            onRetry={() => void ownSets.reload()}
          />
        )}
        {ownSets.isLoading && !sets ? <LabSkeleton shape="page" /> : null}
        {sets?.length === 0 ? (
          <section className="cc-own-set cc-own-set--empty">
            <SetCover set={{ name: "Card Lab", colors: [CardColor.Purple, CardColor.Blue], coverImageHash: null }} />
            <div className="cc-own-set__copy">
              <h2>{t("cardLab.mine.emptyTitle")}</h2>
              <p>{t("cardLab.mine.emptyBody", { count: cardsPerSet })}</p>
            </div>
            <div className="cc-own-set__actions">{createButton}</div>
          </section>
        ) : null}
        {sets && sets.length > 0 ? (
          <div className="cc-my-sets__slots">
            {sets.map((set) => (
              <OwnSetCard key={set.setId} set={set} navigate={navigate} />
            ))}
          </div>
        ) : null}
        {sets && sets.length >= setsPerAccount ? (
          <p className="cc-my-sets__full">{t("cardLab.mine.full", { count: setsPerAccount })}</p>
        ) : null}

        <div className="cc-my-sets__library">
          <LabSection
            title={t("cardLab.mine.addedTitle")}
            icon={Icons.Bookmark}
            action={
              <LabLink className="cc-text-link" route={customCardsRoutes.browseSets()} navigate={navigate}>
                {t("customCards.name.browseSets")}
                <Icons.ArrowRight size={16} />
              </LabLink>
            }
            count={added?.length || undefined}
            note={added?.length === 0 ? t("cardLab.mine.addedNote") : undefined}
            focusRef={libraryRef}
          >
            {library.error === undefined ? null : (
              <LoadFailure
                title={t("cardLab.mine.addedFailed")}
                error={library.error}
                onRetry={() => void library.reload()}
              />
            )}
            {library.isLoading && !added ? <LabSkeleton shape="rows" /> : null}
            {added && added.length > 0 ? (
              <ul className="cc-lab-rows">
                {added.map((entry) => (
                  <LibrarySetRow key={entry.set.setId} entry={entry} navigate={navigate} onChanged={refreshLibrary} />
                ))}
              </ul>
            ) : null}
          </LabSection>

          <LabSection
            title={t("cardLab.mine.decksTitle")}
            icon={Icons.Cards}
            count={decks?.length || undefined}
            action={
              !isLoadingSets && decks && decks.length < customCardLimits.decksPerAccount ? (
                <BuildDeckButton sets={deckSets} navigate={navigate} />
              ) : null
            }
            note={
              decks?.length === 0 && !isLoadingSets
                ? t(needsSet ? "cardLab.mine.decksEmpty" : "cardLab.mine.decksNote")
                : undefined
            }
            focusRef={decksRef}
          >
            {customDecks.error === undefined ? null : (
              <LoadFailure
                title={t("cardLab.mine.decksFailed")}
                error={customDecks.error}
                onRetry={() => void customDecks.reload()}
              />
            )}
            {customDecks.isLoading && !decks ? <LabSkeleton shape="rows" /> : null}
            {[...groupDecksBySet(decks ?? [])].map(([setId, setDecks]) => (
              <CustomDeckGroup
                key={setId}
                set={identities.get(setId)}
                decks={setDecks}
                navigate={navigate}
                onDelete={setDeckToDelete}
              />
            ))}
          </LabSection>
        </div>
      </div>
      {isCreating ? <CreateSetDialog navigate={navigate} onClose={() => setIsCreating(false)} /> : null}
      {deckToDelete ? (
        <ConfirmDialog
          title={t("cardLab.mine.deleteDeckTitle", { name: deckToDelete.name })}
          body={t("cardLab.mine.deleteDeckBody")}
          confirmLabel={t("cardLab.workspace.deleteDeck")}
          cancelLabel={t("cardLab.workspace.keepDeck")}
          onConfirm={() => deleteDeck(deckToDelete)}
          onClose={() => setDeckToDelete(undefined)}
        />
      ) : null}
      {message ? <SuccessToast message={message} onDismiss={dismissMessage} /> : null}
    </>
  );
}
