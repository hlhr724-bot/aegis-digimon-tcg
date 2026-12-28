import { useId, useState, type FormEvent } from "react";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomReportReason } from "@aegis/shared/customCards/CustomReportReason";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { getCustomCardsErrorKey } from "@/customCards/api/getCustomCardsErrorKey";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { Alert, Button } from "@/design/primitives";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/reportCustomSetDialog.css";

type Props = {
  customBuild: CustomBuildReference;
  subjectName: string;
  cardNumber?: number;
  onClose: () => void;
  onSent: () => void;
};

const REASON_LABEL_KEYS: Record<CustomReportReason, TranslationKey> = {
  [CustomReportReason.SEXUAL.value]: "customCards.report.reasonSexual",
  [CustomReportReason.VIOLENCE.value]: "customCards.report.reasonViolence",
  [CustomReportReason.HATE.value]: "customCards.report.reasonHate",
  [CustomReportReason.STOLEN.value]: "customCards.report.reasonStolen",
  [CustomReportReason.SCRIPT_MISMATCH.value]: "customCards.report.reasonScriptMismatch",
  [CustomReportReason.OTHER.value]: "customCards.report.reasonOther",
};

export function ReportCustomSetDialog({ customBuild, subjectName, cardNumber, onClose, onSent }: Props) {
  const { t } = useTranslation();
  const formId = useId();
  const detailsId = useId();
  const [reason, setReason] = useState<CustomReportReason>();
  const [details, setDetails] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [errorKey, setErrorKey] = useState<TranslationKey>();

  async function sendReport(event: FormEvent) {
    event.preventDefault();
    if (!reason) {
      return;
    }
    setIsSending(true);
    setErrorKey(undefined);
    try {
      await customCardsApi.reportSet({
        setId: customBuild.setId,
        request: {
          reason,
          build: customBuild.build,
          ...(details.trim() && { details: details.trim() }),
          ...(cardNumber !== undefined && { cardNumber }),
        },
      });
      onSent();
    } catch (error) {
      setErrorKey(getCustomCardsErrorKey(error));
      setIsSending(false);
    }
  }

  return (
    <SheetDialog
      eyebrow={t(cardNumber === undefined ? "customCards.report.reportSet" : "customCards.report.reportCard")}
      title={subjectName}
      closeOnBackdrop={!details}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("customCards.action.cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={!reason || isSending}>
            {t(isSending ? "customCards.report.sending" : "customCards.report.send")}
          </Button>
        </>
      }
    >
      <form id={formId} className="cc-report" onSubmit={(event) => void sendReport(event)}>
        <fieldset className="cc-report__reasons">
          <legend>{t("customCards.report.question")}</legend>
          {Object.values(CustomReportReason).map(({ value }) => (
            <label key={value}>
              <input
                type="radio"
                name={`${formId}-reason`}
                value={value}
                checked={reason === value}
                onChange={() => setReason(value)}
              />
              <span>{t(REASON_LABEL_KEYS[value])}</span>
            </label>
          ))}
        </fieldset>
        <div className="aegis-field">
          <label className="aegis-field__label" htmlFor={detailsId}>
            {t("customCards.report.details")}
          </label>
          <textarea
            id={detailsId}
            className="aegis-field__control"
            rows={3}
            maxLength={customCardLimits.reportDetailsMaxLength}
            placeholder={t("customCards.report.detailsHint")}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
          />
        </div>
        <p className="cc-report__next">{t("customCards.report.next")}</p>
        {errorKey ? <Alert tone="danger">{t(errorKey)}</Alert> : null}
      </form>
    </SheetDialog>
  );
}
