import { useCallback, useRef, useState } from "react";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { useCustomBuild } from "@/customCards/builds/useCustomBuild";
import { EmptyState } from "@/customCards/components/EmptyState";
import { ReportCustomSetDialog } from "@/customCards/components/ReportCustomSetDialog";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { SetAside } from "@/customCards/lab/setPage/SetAside";
import { SetContents } from "@/customCards/lab/setPage/SetContents";
import { SetHero } from "@/customCards/lab/setPage/SetHero";
import { BackLink } from "@/customCards/lab/shared/BackLink";
import { hasCustomCardsError } from "@/customCards/lab/shared/hasCustomCardsError";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { SignInDialog } from "@/customCards/lab/shared/SignInDialog";
import { useRequest } from "@/customCards/lab/shared/useRequest";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Alert, Button } from "@/design/primitives";
import { SuccessToast } from "@/design/SuccessToast";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/setPage/setPage.css";

type Props = CustomCardsScreenProps & { setId: string };

type ReportSubject = { name: string; cardNumber?: number };

export function SetPageScreen({ setId, signedIn, onSignIn, navigate }: Props) {
  const { t } = useTranslation();
  const loadPage = useCallback(() => customCardsApi.getSetPage({ setId }), [setId]);
  const { value: page, error, isLoading, reload } = useRequest(loadPage);
  const customBuild = useCustomBuild(page?.latestBuild);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [report, setReport] = useState<ReportSubject>();
  const [message, setMessage] = useState<string>();
  const dismissMessage = useCallback(() => setMessage(undefined), []);
  const titleRef = useRef<HTMLHeadingElement>(null);

  function runSignedIn(work: () => void) {
    if (signedIn) {
      work();
      return;
    }
    setNeedsSignIn(true);
  }

  async function refreshPage(done: string) {
    await reload();
    setMessage(done);
    titleRef.current?.focus();
  }

  const isMissing = hasCustomCardsError({ error, code: CustomCardsError.SET_NOT_FOUND.value });
  const isLinkOnly = page?.visibility === CustomSetVisibility.UNLISTED.value && !page.isOwner;
  const isOwnDraft = page?.visibility === CustomSetVisibility.DRAFT.value && page.isOwner;

  return (
    <main className="aegis-page cc-lab-page">
      <div className="aegis-page__wrap">
        <BackLink route={customCardsRoutes.browseSets()} label={t("customCards.name.browseSets")} navigate={navigate} />
        <div className="aegis-page__body">
          {isLoading && !page ? <LabSkeleton shape="page" /> : null}
          {isMissing ? (
            <EmptyState
              title={t("cardLab.setMissingTitle")}
              body={t("cardLab.setMissingBody")}
              actions={
                <Button variant="secondary" onClick={() => navigate(customCardsRoutes.browseSets())}>
                  {t("customCards.name.browseSets")}
                </Button>
              }
            />
          ) : null}
          {error !== undefined && !isMissing ? (
            <LoadFailure
              title={t(page ? "cardLab.refreshFailed" : "cardLab.loadFailed")}
              error={error}
              onRetry={() => void reload()}
            />
          ) : null}
          {page && !isMissing ? (
            <>
              {isLinkOnly ? (
                <Alert title={t("cardLab.set.linkTitle", { author: page.authorName })}>
                  {t("cardLab.set.linkBody")}
                </Alert>
              ) : null}
              {isOwnDraft ? <Alert title={t("cardLab.set.draftTitle")}>{t("cardLab.set.draftBody")}</Alert> : null}
              <SetHero
                page={page}
                titleRef={titleRef}
                navigate={navigate}
                runSignedIn={runSignedIn}
                onChanged={refreshPage}
              />
              <div className="cc-lab-columns">
                <SetContents
                  page={page}
                  customBuild={customBuild}
                  navigate={navigate}
                  onReportCard={page.isOwner ? undefined : (subject) => runSignedIn(() => setReport(subject))}
                />
                <SetAside
                  page={page}
                  navigate={navigate}
                  onReport={page.isOwner ? undefined : () => runSignedIn(() => setReport({ name: page.name }))}
                />
              </div>
            </>
          ) : null}
        </div>
      </div>
      {needsSignIn ? <SignInDialog onSignIn={onSignIn} onClose={() => setNeedsSignIn(false)} /> : null}
      {report && page ? (
        <ReportCustomSetDialog
          customBuild={page.latestBuild}
          subjectName={report.name}
          cardNumber={report.cardNumber}
          onClose={() => setReport(undefined)}
          onSent={() => {
            setReport(undefined);
            setMessage(t("customCards.report.sent"));
          }}
        />
      ) : null}
      {message ? <SuccessToast message={message} onDismiss={dismissMessage} /> : null}
    </main>
  );
}
