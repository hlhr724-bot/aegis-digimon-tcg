import { useCallback, useId, useState } from "react";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { CustomBuildStatus } from "@/customCards/builds/CustomBuildStatus";
import { useCustomBuild } from "@/customCards/builds/useCustomBuild";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { EmptyState } from "@/customCards/components/EmptyState";
import { SetIdentityRow } from "@/customCards/components/SetIdentityRow";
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
  isOwn: boolean;
  target: CustomPlayTarget;
  onStartMatch: (request: CustomMatchRequest) => void;
};

export function PlaySetSetup({ setId, isOwn, target, signedIn, navigate, onStartMatch }: Props) {
  const { t } = useTranslation();
  const versionId = useId();
  const [chosenBuild, setChosenBuild] = useState(target.build);
  const prefersPreview = target.mode === CustomPlayMode.BOT.value;
  const loadDetails = useCallback(
    () => loadPlaySetDetails({ setId, isOwn, prefersPreview }),
    [setId, isOwn, prefersPreview],
  );
  const { value: details, error, reload } = useRequest(loadDetails);
  const build = chosenBuild ?? details?.usedBuild;
  const { status, payload, retry } = useCustomBuild(details && build !== undefined ? { setId, build } : undefined);

  if (error) {
    return <LoadFailure title={t("customCards.play.setFailed")} error={error} onRetry={() => void reload()} />;
  }
  if (!details) {
    return <LabSkeleton shape="rows" />;
  }
  if (build === undefined) {
    return (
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
    );
  }
  return (
    <>
      <section className="lobby-setup">
        <SetIdentityRow
          name={details.name}
          colors={details.colors}
          authorName={details.authorName}
          build={payload ?? details.builds.find((candidate) => candidate.build === build)}
          trailing={
            <LabLink className="cc-text-link" route={customCardsRoutes.setPage({ setId })} navigate={navigate}>
              {t("customCards.action.openSet")}
            </LabLink>
          }
        />
        {details.builds.length > 1 ? (
          <div className="aegis-field">
            <label className="aegis-field__label" htmlFor={versionId}>
              {t("customCards.play.version")}
            </label>
            <select
              id={versionId}
              className="aegis-field__control"
              value={build}
              onChange={(event) => setChosenBuild(Number(event.target.value))}
            >
              {details.builds.map((candidate) => (
                <option key={candidate.build} value={candidate.build}>
                  {candidate.version === null
                    ? t("customCards.set.preview", { build: candidate.build })
                    : t("customCards.set.version", { version: candidate.version })}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </section>
      {status === CustomBuildStatus.FAILED.value ? (
        <LoadFailure title={t("customCards.play.setFailed")} onRetry={retry} />
      ) : null}
      {status === CustomBuildStatus.LOADING.value ? <LabSkeleton shape="rows" /> : null}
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
