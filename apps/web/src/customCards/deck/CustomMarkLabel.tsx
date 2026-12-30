import type { CustomSetIdentity } from "@/customCards/builds/CustomSetIdentity";
import { SetGlyph } from "@/customCards/glyph/SetGlyph";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { set: CustomSetIdentity };

export function CustomMarkLabel({ set }: Props) {
  const { t } = useTranslation();
  return (
    <span className="cc-deck-mark">
      <SetGlyph name={set.name} colors={set.colors} iconImageHash={set.iconImageHash} size="tiny" />
      {t("customCards.mark.custom")}
    </span>
  );
}
