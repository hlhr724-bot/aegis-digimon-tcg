import type { ReactNode } from "react";
import { CustomBuildStatus } from "@/customCards/builds/CustomBuildStatus";
import { useCustomBuilds } from "@/customCards/builds/useCustomBuilds";
import { Alert, Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/match/matchCustomBuild.css";

type Props = { customBuild: string; onClose: () => void; children: ReactNode };

export function ReplayCustomBuilds({ customBuild, onClose, children }: Props) {
  const { t } = useTranslation();
  const { status, retry } = useCustomBuilds(customBuild);
  if (status === CustomBuildStatus.READY.value) {
    return children;
  }
  const hasFailed = status === CustomBuildStatus.FAILED.value;
  return (
    <div className="cc-replay-build">
      {hasFailed ? (
        <Alert tone="danger">{t("customCards.replay.notLoaded")}</Alert>
      ) : (
        <p role="status">{t("customCards.replay.loading")}</p>
      )}
      <div className="cc-replay-build__actions">
        {hasFailed ? <Button onClick={retry}>{t("customCards.action.retry")}</Button> : null}
        <Button variant="secondary" onClick={onClose}>
          {t("customCards.action.back")}
        </Button>
      </div>
    </div>
  );
}
