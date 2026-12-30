import { useState } from "react";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { parseCustomCardId } from "@aegis/shared/customCards/parseCustomCardId";
import { useCustomBuilds } from "@/customCards/builds/useCustomBuilds";
import { ReportCustomSetDialog } from "@/customCards/components/ReportCustomSetDialog";
import { getCardDisplayId } from "@/customCards/getCardDisplayId";
import { CustomFailureReason } from "@/customCards/match/CustomFailureReason";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/match/matchCustomBuild.css";

type Props = {
  customBuild: string;
  reason: string;
  cardId: string;
  signedIn: boolean;
};

type ReportSubject = { customBuild: CustomBuildReference; name: string };

export function CustomMatchFailureNotice({ customBuild, reason, cardId, signedIn }: Props) {
  const { t } = useTranslation();
  const getCardName = useTranslatedCardName();
  const { builds } = useCustomBuilds(customBuild);
  const [subject, setSubject] = useState<ReportSubject>();
  const [isSent, setIsSent] = useState(false);
  const { messageKey } =
    Object.values(CustomFailureReason).find(({ value }) => value === reason) ?? CustomFailureReason.UNEXPECTED_ERROR;
  const card = parseCustomCardId(cardId);
  const cardName = getCardDefinition(cardId) && `${getCardName(cardId)} (${getCardDisplayId(cardId)})`;
  const reportedBuilds = card
    ? builds.filter(({ setId, build }) => setId === card.setId && build === card.build)
    : builds;
  const getSetName = (name: string | undefined) => name ?? t("customCards.failure.unknownSet");

  return (
    <div className="cc-match-failure" role="status">
      <strong>{t("customCards.failure.title")}</strong>
      <p>
        {cardName
          ? t("customCards.failure.card", { name: cardName })
          : t(cardId ? "customCards.failure.unnamedCard" : "customCards.failure.noCard")}{" "}
        {t(messageKey)}
      </p>
      {isSent ? <p>{t("customCards.report.sent")}</p> : null}
      {signedIn && !isSent
        ? reportedBuilds.map(({ setId, build, payload }) => (
            <Button
              key={`${setId}:${build}`}
              variant="secondary"
              size="sm"
              icon={Icons.Flag}
              onClick={() => setSubject({ customBuild: { setId, build }, name: getSetName(payload?.name) })}
            >
              {reportedBuilds.length > 1
                ? t("customCards.failure.reportNamed", { name: getSetName(payload?.name) })
                : t("customCards.failure.report")}
            </Button>
          ))
        : null}
      {signedIn ? null : <p>{t("customCards.failure.signIn")}</p>}
      {subject ? (
        <ReportCustomSetDialog
          customBuild={subject.customBuild}
          subjectName={subject.name}
          cardNumber={card?.cardNumber}
          onClose={() => setSubject(undefined)}
          onSent={() => {
            setSubject(undefined);
            setIsSent(true);
          }}
        />
      ) : null}
    </div>
  );
}
