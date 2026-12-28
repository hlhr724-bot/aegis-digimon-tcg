import { useState } from "react";
import { CustomBuildStatus } from "@/customCards/builds/CustomBuildStatus";
import { useCustomBuilds } from "@/customCards/builds/useCustomBuilds";
import { SetVersionTag } from "@/customCards/components/SetVersionTag";
import { Icons } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/match/matchCustomBuild.css";

type Props = { customBuild: string | undefined };

export function MatchCustomBuild({ customBuild }: Props) {
  const { t } = useTranslation();
  const { status, builds, retry } = useCustomBuilds(customBuild);
  const [closedBuilds, setClosedBuilds] = useState<string>();
  if (status === CustomBuildStatus.FAILED.value) {
    return (
      <div className="cc-match-build" role="alert">
        <span>{t("customCards.error.buildNotLoaded")}</span>
        <Button size="sm" onClick={retry}>
          {t("customCards.action.retry")}
        </Button>
      </div>
    );
  }
  if (builds.length < 2 || status !== CustomBuildStatus.READY.value || closedBuilds === customBuild) {
    return null;
  }
  return (
    <div className="cc-match-build" role="status">
      <span className="cc-match-build__sets">
        {builds.map(({ setId, build, payload }) => (
          <span key={`${setId}:${build}`}>
            <b>{payload?.name}</b>
            <SetVersionTag build={{ build, version: payload?.version ?? null }} />
          </span>
        ))}
      </span>
      <IconButton
        size="sm"
        variant="ghost"
        label={t("customCards.action.close")}
        onClick={() => setClosedBuilds(customBuild)}
      >
        <Icons.X size={16} />
      </IconButton>
    </div>
  );
}
