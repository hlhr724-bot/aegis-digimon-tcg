import type { ReactNode } from "react";
import type { CustomBuildSummary } from "@aegis/shared/customCards/CustomBuildContracts";
import { SetVersionTag } from "@/customCards/components/SetVersionTag";
import { formatLabDate } from "@/customCards/lab/shared/formatLabDate";
import { Badge } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/shared/lab.css";

type Props = { builds: readonly CustomBuildSummary[]; draft?: ReactNode };

export function VersionHistory({ builds, draft }: Props) {
  const { t, locale } = useTranslation();
  return (
    <ol className="cc-versions">
      {draft ? <li data-draft>{draft}</li> : null}
      {builds.map((build, index) => (
        <li key={build.build}>
          <div className="cc-versions__title">
            <SetVersionTag build={build} locked />
            <time dateTime={new Date(build.createdAt).toISOString()}>
              {formatLabDate({ timestamp: build.createdAt, locale })}
            </time>
            {index === 0 ? <Badge tone="success">{t("customCards.status.current")}</Badge> : null}
          </div>
          {build.notes ? <p>{build.notes}</p> : null}
          <small>
            {t(build.cardCount === 1 ? "customCards.set.cardCountOne" : "customCards.set.cardCountOther", {
              count: build.cardCount,
            })}
            {" · "}
            {build.manualCount === 0
              ? t("customCards.set.allScripted")
              : t("customCards.set.manualCount", { count: build.manualCount })}
          </small>
        </li>
      ))}
    </ol>
  );
}
