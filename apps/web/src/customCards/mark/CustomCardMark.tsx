import type { CustomCardDefinition } from "@aegis/shared/customCards/CustomCardDefinition";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import { useCustomBuildVersion } from "@/customCards/builds/useCustomBuildVersion";
import { SetGlyph } from "@/customCards/glyph/SetGlyph";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/mark/customCardMark.css";

type Props = { cardId: string };

function MarkSpine({ custom, colors }: Pick<CustomCardDefinition, "custom" | "colors">) {
  const { t } = useTranslation();
  const identity = customBuildStore.getSetIdentity(custom);
  const label = t("customCards.mark.custom");
  return (
    <span className="cc-card-mark" role="img" aria-label={label} data-custom-mark>
      <span className="cc-card-mark__spine" aria-hidden="true">
        <SetGlyph name={identity?.name ?? custom.setCode} colors={identity?.colors ?? colors} size="fluid" />
        <span className="cc-card-mark__word">{label}</span>
      </span>
    </span>
  );
}

export function CustomCardMark({ cardId }: Props) {
  useCustomBuildVersion();
  const definition = getCardDefinition(cardId);
  return definition?.custom ? <MarkSpine custom={definition.custom} colors={definition.colors} /> : null;
}
