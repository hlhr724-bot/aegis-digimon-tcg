import { useId } from "react";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CardColor } from "@aegis/shared/schema/enums";
import { Chip } from "@/customCards/components/Chip";
import { ChipRow } from "@/customCards/components/ChipRow";
import { FieldProblem } from "@/customCards/editor/details/FieldProblem";
import { ColorDot } from "@/design/primitives";
import { COLOR_KEYS } from "@/design/theme";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { colors: readonly CardColor[]; problem: string | undefined; onChange: (colors: CardColor[]) => void };

export function ColorField({ colors, problem, onChange }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const isFull = colors.length >= customCardLimits.colorsMax;
  return (
    <div className="aegis-field">
      <span id={id} className="aegis-field__label">
        {t("customCards.editor.details.colors")}
      </span>
      <ChipRow label={t("customCards.editor.details.colors")}>
        {(COLOR_KEYS as readonly CardColor[]).map((color) => {
          const isSelected = colors.includes(color);
          return (
            <Chip
              key={color}
              selected={isSelected}
              disabled={isFull && !isSelected}
              leading={<ColorDot color={color} size={10} />}
              onClick={() => onChange(isSelected ? colors.filter((other) => other !== color) : [...colors, color])}
            >
              {t(`game.color.${color as (typeof COLOR_KEYS)[number]}`)}
            </Chip>
          );
        })}
      </ChipRow>
      <span className="aegis-field__message">
        {t("customCards.editor.details.colorsHint", { limit: customCardLimits.colorsMax })}
      </span>
      <FieldProblem message={problem} />
    </div>
  );
}
