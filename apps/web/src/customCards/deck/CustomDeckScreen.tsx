import { useMemo, useState } from "react";
import type { CustomDeckContents } from "@aegis/shared/customCards/CustomDeckContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import { CustomBuildStatus } from "@/customCards/builds/CustomBuildStatus";
import { useCustomBuild } from "@/customCards/builds/useCustomBuild";
import { useDraftCustomBuild } from "@/customCards/builds/useDraftCustomBuild";
import { EmptyState } from "@/customCards/components/EmptyState";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { CustomDeckEditor } from "@/customCards/deck/CustomDeckEditor";
import type { CustomDeckSet } from "@/customCards/deck/CustomDeckSet";
import type { CustomDeckSource } from "@/customCards/deck/CustomDeckSource";
import { loadCustomDeckSource } from "@/customCards/deck/loadCustomDeckSource";
import { leaveGuard } from "@/customCards/editor/leave/leaveGuard";
import { BackLink } from "@/customCards/lab/shared/BackLink";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { useRequest } from "@/customCards/lab/shared/useRequest";
import type { CustomDeckTarget } from "@/customCards/navigation/CustomCardsRoute";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/deck/customDeck.css";

type Props = CustomCardsScreenProps & { target: CustomDeckTarget };

type LoadedDeckProps = Pick<Props, "target" | "navigate">;

type UsedDeckSet = { set?: CustomDeckSet; hasFailed: boolean; retry: () => void };

function useCustomDeckSet(source: CustomDeckSource | undefined): UsedDeckSet {
  const { status, payload, retry } = useCustomBuild(source?.publishedBuild);
  const draftSet = source?.draftSet;
  const draftBuild = useDraftCustomBuild(draftSet);
  const customBuild = source?.publishedBuild ?? draftBuild;
  const setId = customBuild?.setId;
  const build = customBuild?.build;
  const identity = customBuild && customBuildStore.getSetIdentity(customBuild);
  const set = useMemo(() => {
    if (setId === undefined || build === undefined || !identity) {
      return undefined;
    }
    const cardNumbers = draftSet
      ? draftSet.cards.map(({ cardNumber }) => cardNumber)
      : (payload?.cards ?? []).map(({ definition }) => definition.custom.cardNumber);
    return {
      ...identity,
      customBuild: { setId, build },
      build: draftSet ? null : { build, version: payload?.version ?? null },
      cardNumbers: new Set(cardNumbers),
    };
  }, [setId, build, identity, draftSet, payload]);
  return { set, hasFailed: Boolean(source?.publishedBuild) && status === CustomBuildStatus.FAILED.value, retry };
}

function LoadedDeck({ target, navigate }: LoadedDeckProps) {
  const { t } = useTranslation();
  const [load] = useState(() => () => loadCustomDeckSource(target));
  const { value: source, error, isLoading, reload } = useRequest(load);
  const { set, hasFailed, retry } = useCustomDeckSet(source);
  if (error !== undefined || hasFailed) {
    return (
      <LoadFailure
        title={t("customDeck.loadFailed")}
        error={error}
        onRetry={error === undefined ? retry : () => void reload()}
      />
    );
  }
  if (isLoading || !source || !set) {
    return <LabSkeleton shape="page" />;
  }
  const { setId, deckId, savedContents, draftSet } = source;
  const build = source.publishedBuild?.build;
  const room = target.kind === "showcaseDeck" ? undefined : target.room;

  function save(contents: CustomDeckContents): Promise<unknown> {
    return draftSet
      ? customCardsApi.putShowcaseDeck({ setId, deckId, request: contents })
      : customCardsApi.putDeck({ deckId, request: { setId, ...contents } });
  }

  async function deleteDeck() {
    if (draftSet) {
      await customCardsApi.deleteShowcaseDeck({ setId, deckId });
      leaveGuard.set(undefined);
      navigate(customCardsRoutes.setWorkspace({ setId }));
      return;
    }
    await customCardsApi.deleteDeck({ deckId });
    leaveGuard.set(undefined);
    navigate(customCardsRoutes.cardLab());
  }

  return (
    <CustomDeckEditor
      set={set}
      savedContents={savedContents}
      navigate={navigate}
      onSave={save}
      onFirstSave={() =>
        navigate(
          draftSet
            ? customCardsRoutes.showcaseDeck({ setId, deckId })
            : customCardsRoutes.deck({ deckId, build, room }),
        )
      }
      onDelete={deleteDeck}
      room={room}
      onPlay={
        draftSet
          ? undefined
          : () =>
              navigate(
                customCardsRoutes.play({ setId, deckId, build, ...(room && { roomCode: room.code, mode: room.mode }) }),
              )
      }
    />
  );
}

export function CustomDeckScreen({ target, signedIn, onSignIn, navigate }: Props) {
  const { t } = useTranslation();
  const isShowcase = target.kind === "showcaseDeck";
  return (
    <main className="aegis-page cc-deck-page">
      <div className="aegis-page__wrap">
        <BackLink
          route={isShowcase ? customCardsRoutes.setWorkspace({ setId: target.setId }) : customCardsRoutes.cardLab()}
          label={t(isShowcase ? "customDeck.backToSet" : "customCards.name.cardLab")}
          navigate={navigate}
        />
        <div className="cc-deck-page__body">
          {signedIn ? (
            <LoadedDeck target={target} navigate={navigate} />
          ) : (
            <EmptyState
              title={t("customDeck.signIn")}
              body={t("customCards.notice.signIn")}
              actions={<Button onClick={onSignIn}>{t("customCards.action.signIn")}</Button>}
            />
          )}
        </div>
      </div>
    </main>
  );
}
