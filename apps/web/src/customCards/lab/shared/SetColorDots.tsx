import { CardColor } from "@aegis/shared/schema/enums";
import { ColorDot } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/shared/lab.css";

type Props = { colors: readonly CardColor[] };

export function SetColorDots({ colors }: Props) {
  const { t } = useTranslation();
  if (colors.length === 0) {
    return null;
  }
  const names = colors.map((color) => t(`game.color.${color}`)).join(", ");
  return (
    <span className="cc-color-dots" role="img" aria-label={t("cardLab.colors", { colors: names })}>
      {colors.map((color) => (
        <ColorDot key={color} color={color} size={9} />
      ))}
    </span>
  );
}
