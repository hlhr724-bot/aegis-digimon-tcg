import { useState } from "react";
import type {
  ReportedCustomSet,
  ResolveCustomReportsRequest,
} from "@aegis/shared/customCards/CustomModerationContracts";
import { CustomReportReason } from "@aegis/shared/customCards/CustomReportReason";
import { CustomReportResolution } from "@aegis/shared/customCards/CustomReportResolution";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { formatCustomCardDisplayId } from "@aegis/shared/customCards/formatCustomCardDisplayId";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { useAction } from "@/customCards/lab/shared/useAction";
import { StaffNoteField } from "@/customCards/staff/StaffNoteField";
import { StaffSetLink } from "@/customCards/staff/StaffSetLink";
import { Badge, Button } from "@/design/primitives";
import { relativeTime } from "@/i18n/relativeTime";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { reportedSet: ReportedCustomSet; onResolved: () => void };

const REASON_LABEL_KEYS: Record<CustomReportReason, TranslationKey> = {
  [CustomReportReason.SEXUAL.value]: "customCards.report.reasonSexual",
  [CustomReportReason.VIOLENCE.value]: "customCards.report.reasonViolence",
  [CustomReportReason.HATE.value]: "customCards.report.reasonHate",
  [CustomReportReason.STOLEN.value]: "customCards.report.reasonStolen",
  [CustomReportReason.SCRIPT_MISMATCH.value]: "customCards.report.reasonScriptMismatch",
  [CustomReportReason.OTHER.value]: "customCards.report.reasonOther",
};

export function ReportedSetItem({ reportedSet: { set, moderationState, reports }, onResolved }: Props) {
  const { t, locale } = useTranslation();
  const { isPending, error, run } = useAction();
  const [isConfirmingBlock, setIsConfirmingBlock] = useState(false);
  const [note, setNote] = useState("");
  const { build: latestBuild, version } = set.latestBuild;

  const resolve = (request: ResolveCustomReportsRequest) =>
    run(async () => {
      await customCardsApi.resolveReports({ setId: set.setId, request });
      onResolved();
    });

  const dismiss = () => resolve({ resolution: CustomReportResolution.DISMISS.value });
  const block = () =>
    resolve({ resolution: CustomReportResolution.BLOCK.value, ...(note.trim() && { note: note.trim() }) });

  return (
    <>
      <div className="reported-tournaments__head">
        <StaffSetLink set={set} />
        {moderationState === CustomSetModerationState.BLOCKED.value ? (
          <Badge tone="danger">{t("cardLab.mine.blocked")}</Badge>
        ) : null}
      </div>
      <ul className="reported-tournaments__reports">
        {reports.map((report, index) => (
          <li key={index}>
            <strong>{t(REASON_LABEL_KEYS[report.reason])}</strong>
            {report.details ? <p>{report.details}</p> : null}
            <small>
              {report.build === latestBuild && version !== null
                ? t("customCards.set.version", { version })
                : t("customCards.staff.reports.olderBuild", { build: report.build })}{" "}
              ·{" "}
              {report.cardNumber === null
                ? null
                : `${formatCustomCardDisplayId({ setCode: set.setCode, cardNumber: report.cardNumber })} · `}
              {report.reporterName ?? t("community.reports.formerPlayer")} ·{" "}
              <time dateTime={new Date(report.createdAt).toISOString()}>
                {relativeTime({ at: report.createdAt, locale })}
              </time>
            </small>
          </li>
        ))}
      </ul>
      <ActionError error={error} />
      {isConfirmingBlock ? (
        <div className="reported-tournaments__confirm">
          <p>{t("customCards.staff.reports.blockConfirm")}</p>
          <StaffNoteField value={note} onChange={setNote} autoFocus />
          <div className="reported-tournaments__actions">
            <Button variant="danger" size="sm" disabled={isPending} onClick={() => void block()}>
              {t("customCards.staff.reports.blockConfirmYes")}
            </Button>
            <Button variant="secondary" size="sm" disabled={isPending} onClick={() => setIsConfirmingBlock(false)}>
              {t("customCards.action.cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="reported-tournaments__actions">
          <Button variant="secondary" size="sm" disabled={isPending} onClick={() => void dismiss()}>
            {t("customCards.staff.reports.dismiss")}
          </Button>
          <Button variant="danger" size="sm" disabled={isPending} onClick={() => setIsConfirmingBlock(true)}>
            {t("customCards.staff.reports.block")}
          </Button>
        </div>
      )}
    </>
  );
}
