import { useCallback, useMemo, useRef, useState } from "react";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import type { CustomSetIdentity } from "@/customCards/builds/CustomSetIdentity";
import { EmptyState } from "@/customCards/components/EmptyState";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { CreateSetDialog } from "@/customCards/lab/mine/CreateSetDialog";
import { CustomDeckGroup } from "@/customCards/lab/mine/CustomDeckGroup";
import { groupDecksBySet } from "@/customCards/lab/mine/groupDecksBySet";
import { LibrarySetRow } from "@/customCards/lab/mine/LibrarySetRow";
import { OwnSetCard } from "@/customCards/lab/mine/OwnSetCard";
import { ConfirmDialog } from "@/customCards/lab/shared/ConfirmDialog";
import { DashedAction } from "@/customCards/lab/shared/DashedAction";
import { LabSection } from "@/customCards/lab/shared/LabSection";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LimitMeter } from "@/customCards/lab/shared/LimitMeter";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { useRequest } from "@/customCards/lab/shared/useRequest";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { PageHeader } from "@/design/PageHeader";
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
    () =>
      new Map<string, CustomSetIdentity>(
        [...(sets ?? []), ...(added ?? []).map(({ set }) => set)].map((set) => [set.setId, set]),
      ),
    [sets, added],
  );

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
      <PageHeader
        title={t("customCards.name.cardLab")}
        actions={
          sets ? (
            <LimitMeter label={t("cardLab.mine.setsUsed")} value={sets.length} limit={setsPerAccount} />
          ) : undefined
        }
      />
      <div className="cc-my-sets">
        {ownSets.error === undefined ? null : (
          <LoadFailure
            title={t("cardLab.mine.setsFailed")}
            error={ownSets.error}
            onRetry={() => void ownSets.reload()}
          />
        )}
        {ownSets.isLoading && !sets ? <LabSkeleton shape="tiles" /> : null}
        {sets?.length === 0 ? (
          <EmptyState
            title={t("cardLab.mine.emptyTitle")}
            body={t("cardLab.mine.emptyBody", { count: cardsPerSet })}
            actions={
              <>
                <Button icon={Icons.Plus} onClick={() => setIsCreating(true)}>
                  {t("cardLab.mine.create")}
                </Button>
                <Button variant="ghost" onClick={() => navigate(customCardsRoutes.browseSets())}>
                  {t("customCards.name.browseSets")}
                </Button>
              </>
            }
          />
        ) : null}
        {sets && sets.length > 0 ? (
          <div className="cc-my-sets__slots">
            {sets.map((set, index) => (
              <OwnSetCard
                key={set.setId}
                set={set}
                editVariant={index === 0 ? "primary" : "secondary"}
                navigate={navigate}
              />
            ))}
            {sets.length < setsPerAccount ? (
              <DashedAction
                title={t("cardLab.mine.create")}
                hint={t("cardLab.mine.createHint", { count: setsPerAccount })}
                onClick={() => setIsCreating(true)}
              />
            ) : null}
          </div>
        ) : null}
        {sets && sets.length >= setsPerAccount ? (
          <p className="cc-my-sets__full">{t("cardLab.mine.full", { count: setsPerAccount })}</p>
        ) : null}

        <LabSection
          title={t("cardLab.mine.addedTitle")}
          count={added?.length}
          note={t("cardLab.mine.addedNote")}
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
          {added?.length === 0 ? (
            <p className="cc-my-sets__none">
              {t("cardLab.mine.addedEmpty")}
              <button type="button" onClick={() => navigate(customCardsRoutes.browseSets())}>
                {t("customCards.name.browseSets")}
              </button>
            </p>
          ) : null}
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
          count={decks?.length}
          note={t("cardLab.mine.decksNote")}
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
          {decks?.length === 0 ? <p className="cc-my-sets__none">{t("cardLab.mine.decksEmpty")}</p> : null}
          {[...groupDecksBySet(decks ?? [])].map(([setId, setDecks]) => (
            <CustomDeckGroup
              key={setId}
              setId={setId}
              set={identities.get(setId)}
              decks={setDecks}
              navigate={navigate}
              onDelete={setDeckToDelete}
            />
          ))}
        </LabSection>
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
