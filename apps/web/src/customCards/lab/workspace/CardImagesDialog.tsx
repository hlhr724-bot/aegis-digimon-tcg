import { useId, useRef } from "react";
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
  const { isRunning, doneCount, totalCount, leftCount, failures, error, retry } = useCardImages({
    setId: set.setId,
    onReload,
    onFinished,
  });
  const { isAsking, leave, stay } = useLeaveGuard({ isDirty: isRunning, navigate });
  const isAskingToStop = isRunning && isAsking;
  const close = () => leaveGuard.run(onClose);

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
          <Button variant={isAskingToStop ? "secondary" : "ghost"} onClick={isAskingToStop ? stay : close}>
            {t(isAskingToStop ? "cardLab.cardImages.continue" : "customCards.action.close")}
          </Button>
          {isAskingToStop ? (
            <Button variant="danger" onClick={leave}>
              {t("cardLab.cardImages.stop")}
            </Button>
          ) : null}
          {isRunning ? null : <Button onClick={tryAgain}>{t("customCards.action.retry")}</Button>}
        </>
      }
    >
      <div ref={progressRef} className="cc-card-images" tabIndex={-1}>
        {isRunning ? (
          <>
            <p id={progressId}>{t("cardLab.cardImages.running")}</p>
            <b>{t("cardLab.cardImages.progress", { done: doneCount, total: totalCount })}</b>
            <progress max={Math.max(1, totalCount)} value={doneCount} aria-labelledby={progressId} />
          </>
        ) : null}
        {isAskingToStop ? (
          <Alert tone="warning">
            {t("cardLab.cardImages.left", {
              count: totalCount === 0 ? listCardsWithoutImage(set.cards).length : leftCount,
            })}
          </Alert>
        ) : null}
        {error === undefined ? null : <Alert tone="danger">{t(getCardEditorErrorKey(error))}</Alert>}
        {!isRunning && leftCount > 0 ? (
          <Alert tone="danger">{t("cardLab.cardImages.left", { count: leftCount })}</Alert>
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
