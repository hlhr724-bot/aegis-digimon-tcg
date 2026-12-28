import type { AbuseEvidence, AbuseMessage } from "@aegis/shared/moderation/AbuseEvidence";
import { AccountSanctionPanel } from "@/account/sanctions/AccountSanctionPanel";
import { useTranslation } from "@/i18n/useTranslation";
import "@/bugs/abuseReport.css";

type Props = { abuse: AbuseEvidence; accountNames: Record<string, string>; feedbackId: number };

export function AbuseReportPanel({ abuse, accountNames, feedbackId }: Props) {
  const { t, locale } = useTranslation();
  const getSenderName = ({ senderId, spectator }: AbuseMessage): string => {
    if (senderId === null) {
      return spectator?.name ?? t("feedback.abuse.guest");
    }
    return accountNames[senderId] ?? t("feedback.abuse.deletedAccount");
  };
  return (
    <>
      <section className="abuse-report" aria-label={t("feedback.abuse.messages")}>
        <ol className="abuse-report__messages">
          {abuse.messages.map((message, index) => (
            <li key={index}>
              <span className="abuse-report__sender">
                <strong>{getSenderName(message)}</strong>{" "}
                <time dateTime={new Date(message.sentAt).toISOString()}>
                  {new Date(message.sentAt).toLocaleTimeString(locale)}
                </time>
              </span>
              <span>{message.original ?? message.text}</span>
              {message.original ? <small>{t("feedback.abuse.shownAs", { text: message.text })}</small> : null}
            </li>
          ))}
        </ol>
      </section>
      {Object.entries(accountNames).map(([accountId, name]) => (
        <AccountSanctionPanel key={accountId} accountId={accountId} name={name} feedbackId={feedbackId} />
      ))}
    </>
  );
}
