import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/fanMadeNotice.css";

export function FanMadeNotice() {
  const { t } = useTranslation();
  return (
    <p className="cc-fan-notice">
      <Icons.Info size={16} />
      <span>{t("customCards.notice.fanMade")}</span>
    </p>
  );
}
