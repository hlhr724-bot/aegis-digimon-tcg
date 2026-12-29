import { useCallback, useState } from "react";
import { CustomBuildStatus } from "@/customCards/builds/CustomBuildStatus";
import { useCustomBuild } from "@/customCards/builds/useCustomBuild";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { EmptyState } from "@/customCards/components/EmptyState";
import { useCustomCardsConfiguration } from "@/customCards/configuration/useCustomCardsConfiguration";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { useRequest } from "@/customCards/lab/shared/useRequest";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import type { CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import { getReturningRoom } from "@/customCards/play/getReturningRoom";
import { loadCustomRoom } from "@/customCards/play/loadCustomRoom";
import { RoomDeckChoice } from "@/customCards/play/RoomDeckChoice";
import { RoomInviteDetails } from "@/customCards/play/RoomInviteDetails";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/play/customPlay.css";
import "@/screens/lobby.css";

type Props = Omit<CustomCardsScreenProps, "onSignIn"> & {
  target: CustomPlayTarget;
  code: string;
  onStartMatch: (request: CustomMatchRequest) => void;
};

export function JoinCustomRoom({ target, code, signedIn, navigate, onStartMatch }: Props) {
  const { t } = useTranslation();
  const canUse = useCustomCardsConfiguration()?.canUse;
  const [returningRoom] = useState(() => getReturningRoom(target));
  const [hasAccepted, setHasAccepted] = useState(returningRoom !== undefined);
  const loadRoom = useCallback(async () => returningRoom ?? (await loadCustomRoom({ code })), [returningRoom, code]);
  const { value: room, error, isLoading, reload } = useRequest(loadRoom);
  const { status, payload, retry } = useCustomBuild(canUse ? room?.customBuild : undefined);

  function leave() {
    navigate(customCardsRoutes.play());
  }

  function renderContent() {
    if (canUse === false) {
      return (
        <EmptyState
          title={t("customCards.refusal.notAvailableTitle")}
          body={t("customCards.refusal.notAvailable")}
          actions={<Button onClick={() => navigate({ screen: "lobby" })}>{t("customCards.join.officialPlay")}</Button>}
        />
      );
    }
    if (canUse === undefined || isLoading) {
      return <LabSkeleton shape="page" />;
    }
    if (error) {
      return (
        <EmptyState
          title={t("customCards.join.closedTitle")}
          body={t("customCards.join.closedBody")}
          actions={
            <>
              <Button onClick={() => void reload()}>{t("customCards.action.retry")}</Button>
              <Button variant="secondary" onClick={leave}>
                {t("customCards.play.backToHub")}
              </Button>
            </>
          }
        />
      );
    }
    if (!room) {
      return (
        <EmptyState
          title={t("customCards.join.officialTitle")}
          body={t("customCards.join.officialBody", { code })}
          actions={<Button onClick={() => navigate({ screen: "lobby" })}>{t("customCards.join.officialPlay")}</Button>}
        />
      );
    }
    if (status === CustomBuildStatus.FAILED.value) {
      return <LoadFailure title={t("customCards.play.setFailed")} onRetry={retry} />;
    }
    if (!payload) {
      return <LabSkeleton shape="page" />;
    }
    const fromDeckEditor =
      target.deckId !== undefined &&
      target.setId === payload.setId &&
      target.build === payload.build &&
      target.mode === room.mode;
    if (!hasAccepted && !fromDeckEditor) {
      return (
        <RoomInviteDetails
          payload={payload}
          onAccept={() => setHasAccepted(true)}
          onOpenSet={() => navigate(customCardsRoutes.setPage({ setId: room.customBuild.setId }))}
          onLeave={leave}
        />
      );
    }
    return (
      <RoomDeckChoice
        code={room.code}
        preferredDeckId={fromDeckEditor ? target.deckId : undefined}
        payload={payload}
        mode={room.mode}
        signedIn={signedIn}
        navigate={navigate}
        onLeave={leave}
        onJoin={(deck) =>
          onStartMatch({
            customBuild: room.customBuild,
            mode: room.mode,
            deck,
            room: { code: room.code, host: false, ...(returningRoom && { waitForHost: true }) },
          })
        }
      />
    );
  }

  return (
    <div className="lobby-content cc-play-invite">
      <header>
        <h1>{t("customCards.join.title")}</h1>
        <p>{t("customCards.join.roomCode", { code })}</p>
      </header>
      {renderContent()}
    </div>
  );
}
