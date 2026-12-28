import { useEffect, useId, useState, type FormEvent } from "react";
import type { AccountSanction } from "@aegis/shared/moderation/AccountSanction";
import { AccountSanctionKind } from "@aegis/shared/moderation/AccountSanctionKind";
import { MAX_SANCTION_REASON_LENGTH } from "@aegis/shared/moderation/maxSanctionReasonLength";
import { SanctionDuration } from "@aegis/shared/moderation/SanctionDuration";
import { AccountApiError, request } from "@/account/client";
import { Alert, Button } from "@/design/primitives";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/account/sanctions/accountSanctions.css";

type Props = { accountId: string; name: string; feedbackId: number };
type SanctionList = { sanctions: AccountSanction[] };

export function AccountSanctionPanel({ accountId, name, feedbackId }: Props) {
  const { t, locale } = useTranslation();
  const formId = useId();
  const path = `/account/admin/sanctions/${accountId}`;
  const [sanctions, setSanctions] = useState<AccountSanction[]>();
  const [kind, setKind] = useState<AccountSanctionKind>(AccountSanctionKind.MUTE.value);
  const [duration, setDuration] = useState<SanctionDuration>(SanctionDuration.WEEK.value);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<TranslationKey>();

  useEffect(() => {
    let cancelled = false;
    void request<SanctionList>(path)
      .then((loaded) => {
        if (!cancelled) {
          setSanctions(loaded.sanctions);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("moderation.loadFailed");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  async function save(target: AccountSanctionKind, init: RequestInit) {
    setSaving(true);
    setError(undefined);
    try {
      const saved = await request<SanctionList>(`${path}/${target}`, init);
      setSanctions(saved.sanctions);
      setReason("");
    } catch (failure) {
      const isAdmin = failure instanceof AccountApiError && failure.code === "cannot_sanction_admin";
      setError(isAdmin ? "moderation.adminProtected" : "moderation.saveFailed");
    } finally {
      setSaving(false);
    }
  }

  function impose(event: FormEvent) {
    event.preventDefault();
    if (saving || !reason.trim()) {
      return;
    }
    void save(kind, { method: "PUT", body: JSON.stringify({ duration, reason, feedbackId }) });
  }

  return (
    <section className="account-sanctions" aria-labelledby={`${formId}-title`}>
      <h3 id={`${formId}-title`}>{t("moderation.title", { name })}</h3>
      {error ? <Alert tone="danger" title={t(error)} /> : null}
      {sanctions?.length ? (
        <ul className="account-sanctions__list">
          {sanctions.map((sanction) => (
            <li key={sanction.kind}>
              <span>
                <strong>{t(getKindLabelKey(sanction.kind))}</strong>{" "}
                {sanction.expiresAt === null
                  ? t("moderation.noEnd")
                  : t("moderation.until", { date: new Date(sanction.expiresAt).toLocaleString(locale) })}
                {": "}
                {sanction.reason}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={saving}
                onClick={() => void save(sanction.kind, { method: "DELETE" })}
              >
                {t("moderation.lift")}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <form className="account-sanctions__form" onSubmit={impose}>
        <fieldset className="feedback-segments">
          <legend>{t("moderation.help")}</legend>
          {Object.values(AccountSanctionKind).map((option) => (
            <label key={option.value}>
              <input
                type="radio"
                name={`${formId}-kind`}
                checked={kind === option.value}
                onChange={() => setKind(option.value)}
              />
              <span>{t(option.labelKey)}</span>
            </label>
          ))}
        </fieldset>
        <label className="feedback-select">
          <span>{t("moderation.durationLabel")}</span>
          <select value={duration} onChange={(event) => setDuration(event.target.value as SanctionDuration)}>
            {Object.values(SanctionDuration).map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.labelKey)}
              </option>
            ))}
          </select>
        </label>
        <label className="feedback-textfield">
          <span>{t("moderation.reason")}</span>
          <textarea
            rows={2}
            value={reason}
            maxLength={MAX_SANCTION_REASON_LENGTH}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <Button type="submit" variant="danger" size="sm" disabled={saving || !reason.trim()}>
          {t("moderation.apply")}
        </Button>
      </form>
    </section>
  );
}

function getKindLabelKey(value: AccountSanctionKind) {
  return value === AccountSanctionKind.MUTE.value
    ? AccountSanctionKind.MUTE.labelKey
    : AccountSanctionKind.SUSPENSION.labelKey;
}
