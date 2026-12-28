import { useContext } from "react";
import { SocialContext } from "@/social/SocialContext";
import { SuccessToast } from "@/design/SuccessToast";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";

const ERROR_KEYS: Readonly<Record<string, TranslationKey>> = {
  account_silenced: "moderation.silenced",
  message_unavailable: "friends.message.failed",
  rate_limited: "friends.message.failed",
};

export function SocialNotice() {
  const social = useContext(SocialContext);
  const { t } = useTranslation();
  if (social.error) {
    return (
      <SuccessToast message={t(ERROR_KEYS[social.error] ?? "friends.invite.failed")} onDismiss={social.dismissNotice} />
    );
  }
  if (!social.inviteNotice) {
    return null;
  }
  if (social.inviteNotice.expired) {
    return <SuccessToast message={t("friends.invite.expired")} onDismiss={social.dismissNotice} />;
  }
  return (
    <SuccessToast
      message={t(social.inviteNotice.accepted ? "friends.invite.accepted" : "friends.invite.declined")}
      onDismiss={social.dismissNotice}
    />
  );
}
