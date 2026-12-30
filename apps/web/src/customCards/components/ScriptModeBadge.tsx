import type { HalfScriptedSentences } from "@aegis/shared/customCards/HalfScriptedSentences";
import { listHalfScriptedCounts } from "@/customCards/components/listHalfScriptedCounts";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/customCardLabels.css";

type Props = { isScripted: boolean; sentences?: HalfScriptedSentences; plain?: boolean };

export function ScriptModeBadge({ isScripted, sentences, plain = false }: Props) {
  const { t } = useTranslation();
  const Icon = isScripted ? Icons.ScrollText : Icons.Hand;
  const counts = isScripted ? listHalfScriptedCounts(sentences) : [];
  return (
    <>
      <span className="cc-mode-badge" data-mode={isScripted ? "scripted" : "manual"} data-plain={plain || undefined}>
        <Icon size={13} />
        {t(isScripted ? "customCards.mode.scripted" : "customCards.mode.manual")}
      </span>
      {counts.map(({ labelKey, count }) => (
        <span key={labelKey} className="cc-mode-count">
          {t(labelKey, { count })}
        </span>
      ))}
    </>
  );
}
