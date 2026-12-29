import { useEffect, useId, useRef } from "react";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { formatCustomCardDisplayId } from "@aegis/shared/customCards/formatCustomCardDisplayId";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { getCardEditorErrorKey } from "@/customCards/editor/getCardEditorErrorKey";
import { leaveGuard } from "@/customCards/editor/leave/leaveGuard";
import { useLeaveGuard } from "@/customCards/editor/leave/useLeaveGuard";
import { listCardsWithoutImage } from "@/customCards/lab/workspace/listCardsWithoutImage";
import { useCardImages } from "@/customCards/lab/workspace/useCardImages";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/cardImagesDialog.css";
import "@/customCards/lab/workspace/workspace.css";

const ANNOUNCEMENT_STEP = 10;

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  set: OwnCustomSet;
  onReload: () => Promise<void>;
  onFinished: (madeCount: number) => void;
  onClose: () => void;
};

export function CardImagesDialog({ set, navigate, onReload, onFinished, onClose }: Props) {
  const { t } = useTranslation();
  const progressId = useId();
  const progressRef = useRef<HTMLDivElement>(null);
  const {
    isRunning,
    isBusy,
    doneCount,
    totalCount,
    leftCount,
    madeCount,
    untriedCount,
    failedInARow,
    failures,
    error,
    retry,
  } = useCardImages({
    setId: set.setId,
    onReload,
    onFinished,
  });
  const { isAsking, leave, stay } = useLeaveGuard({ isDirty: isRunning, navigate });
  const isAskingToStop = isRunning && isAsking;
  const isLoading = isRunning && totalCount === 0;
  const shownLeftCount = isLoading ? listCardsWithoutImage(set.cards).length : leftCount;
  const close = () => leaveGuard.run(onClose);

  useEffect(() => {
    if (document.activeElement === document.body) {
      progressRef.current?.focus();
    }
  }, [isAskingToStop]);

  function getAnnouncement(): string {
    if (!isRunning) {
      return error === undefined ? t("cardLab.cardImages.done", { count: madeCount }) : "";
    }
    if (isLoading) {
      return "";
    }
    const announcedCount = doneCount - (doneCount % ANNOUNCEMENT_STEP);
    const progress =
      announcedCount === 0
        ? t("cardLab.cardImages.running")
        : t("cardLab.cardImages.progress", { done: announcedCount, total: totalCount });
    return isBusy ? `${t("cardLab.cardImages.busy")} ${progress}` : progress;
  }

  function tryAgain() {
    progressRef.current?.focus();
    retry();
  }

  return (
    <SheetDialog
      eyebrow={set.name}
      title={t("cardLab.cardImages.title")}
      closeOnBackdrop={false}
      onClose={close}
      footer={
        <>
          {isAskingToStop ? (
            <Button variant="danger" className="cc-card-images__stop" onClick={leave}>
              {t("cardLab.cardImages.stop")}
            </Button>
          ) : null}
          <Button variant={isAskingToStop ? "secondary" : "ghost"} onClick={isAskingToStop ? stay : close}>
            {t(isAskingToStop ? "cardLab.cardImages.continue" : "customCards.action.close")}
          </Button>
          {isRunning ? null : <Button onClick={tryAgain}>{t("customCards.action.retry")}</Button>}
        </>
      }
    >
      <div ref={progressRef} className="cc-card-images" tabIndex={-1}>
        <p role="status" className="aegis-sr-only">
          {getAnnouncement()}
        </p>
        {isRunning ? (
          <>
            <p id={progressId}>{t("cardLab.cardImages.running")}</p>
            {isLoading ? null : <b>{t("cardLab.cardImages.progress", { done: doneCount, total: totalCount })}</b>}
            <progress
              max={Math.max(1, totalCount)}
              value={isLoading ? undefined : doneCount}
              aria-labelledby={progressId}
            />
            {isBusy ? <p>{t("cardLab.cardImages.busy")}</p> : null}
          </>
        ) : null}
        {isAskingToStop ? (
          <>
            <b>{t("cardLab.cardImages.leftCount", { count: shownLeftCount })}</b>
            <Alert tone="warning">{t("cardLab.cardImages.left")}</Alert>
          </>
        ) : null}
        {error === undefined ? null : <Alert tone="danger">{t(getCardEditorErrorKey(error))}</Alert>}
        {!isRunning && leftCount > 0 ? (
          <Alert tone="danger" title={t("cardLab.cardImages.leftCount", { count: leftCount })}>
            {untriedCount > 0 ? (
              <p>{t("cardLab.cardImages.stopped", { failed: failedInARow, count: untriedCount })}</p>
            ) : null}
            <p>{t("cardLab.cardImages.left")}</p>
          </Alert>
        ) : null}
        {failures.length > 0 ? (
          <ul className="cc-check-list">
            {failures.map(({ cardNumber, name, error: failure }) => (
              <li key={cardNumber} data-state="blocked">
                <Icons.CircleAlert size={18} />
                <div>
                  <b>{`${name} · ${formatCustomCardDisplayId({ setCode: set.setCode, cardNumber })}`}</b>
                  <span>{t(getCardEditorErrorKey(failure))}</span>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </SheetDialog>
  );
}
