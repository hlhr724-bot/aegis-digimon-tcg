import { useCallback, useState, type ReactNode } from "react";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { CustomBuildStatus } from "@/customCards/builds/CustomBuildStatus";
import { useCustomBuild } from "@/customCards/builds/useCustomBuild";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { EmptyState } from "@/customCards/components/EmptyState";
import { PlaySetHeader } from "@/customCards/play/PlaySetHeader";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { useRequest } from "@/customCards/lab/shared/useRequest";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import type { CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import { loadPlaySetDetails } from "@/customCards/play/loadPlaySetDetails";
import { PlayForm } from "@/customCards/play/PlayForm";
import { useTranslation } from "@/i18n/useTranslation";

type Props = Pick<CustomCardsScreenProps, "signedIn" | "navigate"> & {
  setId: string;
  setName: string;
  setPicker: ReactNode;
  isOwn: boolean;
  target: CustomPlayTarget;
  onStartMatch: (request: CustomMatchRequest) => void;
};

export function PlaySetSetup({ setId, setName, setPicker, isOwn, target, signedIn, navigate, onStartMatch }: Props) {
  const { t } = useTranslation();
  const [chosenBuild, setChosenBuild] = useState(target.build);
  const prefersPreview = target.mode === CustomPlayMode.BOT.value;
  const loadDetails = useCallback(
    () => loadPlaySetDetails({ setId, isOwn, prefersPreview }),
    [setId, isOwn, prefersPreview],
  );
  const { value: details, error, reload } = useRequest(loadDetails);
  const build = chosenBuild ?? details?.usedBuild;
  const { status, payload, retry } = useCustomBuild(details && build !== undefined ? { setId, build } : undefined);

  return (
    <>
      <PlaySetHeader
        setName={setName}
        setPicker={setPicker}
        details={details}
        payload={payload}
        build={build}
        onBuildChange={setChosenBuild}
        navigate={navigate}
      />
      {error ? (
        <LoadFailure title={t("customCards.play.setFailed")} error={error} onRetry={() => void reload()} />
      ) : null}
      {details && build === undefined ? (
        <EmptyState
          compact
          title={t("customCards.play.noVersionTitle")}
          body={t("customCards.play.noVersionBody")}
          actions={
            <LabLink className="cc-text-link" route={customCardsRoutes.setWorkspace({ setId })} navigate={navigate}>
              {t("customCards.action.openSet")}
            </LabLink>
          }
        />
      ) : null}
      {!error && (!details || (build !== undefined && status === CustomBuildStatus.LOADING.value)) ? (
        <LabSkeleton shape="rows" />
      ) : null}
      {status === CustomBuildStatus.FAILED.value ? (
        <LoadFailure title={t("customCards.play.setFailed")} onRetry={retry} />
      ) : null}
      {payload ? (
        <PlayForm
          key={payload.build}
          payload={payload}
          target={target}
          signedIn={signedIn}
          navigate={navigate}
          onStartMatch={onStartMatch}
        />
      ) : null}
    </>
  );
}
