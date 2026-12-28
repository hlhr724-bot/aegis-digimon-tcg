import { useMemo } from "react";
import { parseCustomBuildReference } from "@aegis/shared/customCards/parseCustomBuildReference";
import { CustomBuildStatus } from "@/customCards/builds/CustomBuildStatus";
import { useCustomBuild } from "@/customCards/builds/useCustomBuild";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/match/matchCustomBuild.css";

type Props = { customBuild: string | undefined };

export function MatchCustomBuild({ customBuild }: Props) {
  const { t } = useTranslation();
  const reference = useMemo(() => parseCustomBuildReference(customBuild), [customBuild]);
  const { status, retry } = useCustomBuild(reference);
  if (!reference || status !== CustomBuildStatus.FAILED.value) {
    return null;
  }
  return (
    <div className="cc-match-build" role="alert">
      <span>{t("customCards.error.buildNotLoaded")}</span>
      <Button size="sm" onClick={retry}>
        {t("customCards.action.retry")}
      </Button>
    </div>
  );
}
