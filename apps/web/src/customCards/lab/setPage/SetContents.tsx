import { useState } from "react";
import type { CustomSetPage } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomBuildStatus } from "@/customCards/builds/CustomBuildStatus";
import type { useCustomBuild } from "@/customCards/builds/useCustomBuild";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { SetCards } from "@/customCards/lab/setPage/SetCards";
import { SetDecks } from "@/customCards/lab/setPage/SetDecks";
import { SetPageTab } from "@/customCards/lab/setPage/SetPageTab";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LabTabs } from "@/customCards/lab/shared/LabTabs";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { VersionHistory } from "@/customCards/lab/shared/VersionHistory";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/setPage/setPage.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  page: CustomSetPage;
  customBuild: ReturnType<typeof useCustomBuild>;
  onReportCard?: (card: { name: string; cardNumber: number }) => void;
};

export function SetContents({ page, customBuild: { status, payload, retry }, navigate, onReportCard }: Props) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<SetPageTab>(SetPageTab.CARDS.value);
  const isHistory = tab === SetPageTab.VERSIONS.value;
  return (
    <div className="cc-set-contents">
      <LabTabs
        label={page.name}
        value={tab}
        onChange={setTab}
        tabs={[
          { value: SetPageTab.CARDS.value, label: t("cardLab.set.tabCards"), count: page.latestBuild.cardCount },
          { value: SetPageTab.DECKS.value, label: t("cardLab.set.tabDecks"), count: payload?.showcaseDecks.length },
          { value: SetPageTab.VERSIONS.value, label: t("cardLab.set.tabVersions"), count: page.builds.length },
        ]}
      />
      {isHistory ? (
        <>
          <p className="cc-lab-lead">{t("cardLab.set.versionsLead")}</p>
          <VersionHistory builds={page.builds} />
        </>
      ) : null}
      {!isHistory && status === CustomBuildStatus.LOADING.value ? <LabSkeleton shape="tiles" /> : null}
      {!isHistory && status === CustomBuildStatus.FAILED.value ? (
        <LoadFailure title={t("cardLab.set.cardsFailed")} onRetry={retry} />
      ) : null}
      {payload && tab === SetPageTab.CARDS.value ? <SetCards payload={payload} onReport={onReportCard} /> : null}
      {payload && tab === SetPageTab.DECKS.value ? <SetDecks payload={payload} navigate={navigate} /> : null}
    </div>
  );
}
