import { getCardDefinition } from "@aegis/shared/cards/registry";
import { useCustomBuildVersion } from "@/customCards/builds/useCustomBuildVersion";
import { getCardSignature } from "@/customCards/face/getCardSignature";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/mark/customCardMark.css";

type Props = { cardId: string };

function MarkSpine({ creatorName }: { creatorName?: string }) {
  const { t } = useTranslation();
  const { text, height, length } = getCardSignature(creatorName);
  const label = t("customCards.mark.custom");
  const fontSize = Math.min(3.7, (height - 4) / length);
  return (
    <span className="cc-card-mark" role="img" aria-label={creatorName ? `${label} · ${text}` : label} data-custom-mark>
      <span
        className="cc-card-mark__spine"
        aria-hidden="true"
        style={{ height: `${height}cqw`, fontSize: `${fontSize}cqw` }}
      >
        {text}
      </span>
    </span>
  );
}

export function CustomCardMark({ cardId }: Props) {
  useCustomBuildVersion();
  const custom = getCardDefinition(cardId)?.custom;
  return custom ? <MarkSpine creatorName={custom.creatorName} /> : null;
}
