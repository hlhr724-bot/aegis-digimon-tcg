import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/customCardLabels.css";

type Props = { isScripted: boolean; plain?: boolean };

export function ScriptModeBadge({ isScripted, plain = false }: Props) {
  const { t } = useTranslation();
  const Icon = isScripted ? Icons.ScrollText : Icons.Hand;
  return (
    <span className="cc-mode-badge" data-mode={isScripted ? "scripted" : "manual"} data-plain={plain || undefined}>
      <Icon size={13} />
      {t(isScripted ? "customCards.mode.scripted" : "customCards.mode.manual")}
    </span>
  );
}
