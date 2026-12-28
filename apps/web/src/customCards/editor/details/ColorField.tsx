import { useId } from "react";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CardColor } from "@aegis/shared/schema/enums";
import { Chip } from "@/customCards/components/Chip";
import { ChipRow } from "@/customCards/components/ChipRow";
import { FieldProblem } from "@/customCards/editor/details/FieldProblem";
import { ColorDot } from "@/design/primitives";
import { COLOR_KEYS } from "@/design/theme";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  label: string;
  hint: string;
  colors: readonly CardColor[];
  choices?: readonly CardColor[];
  problem: string | undefined;
  onChange: (colors: CardColor[]) => void;
};

const ALL_COLORS = COLOR_KEYS as readonly CardColor[];

export function ColorField({ label, hint, colors, choices = ALL_COLORS, problem, onChange }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const isFull = colors.length >= customCardLimits.colorsMax;
  return (
    <div className="aegis-field">
      <span id={id} className="aegis-field__label">
        {label}
      </span>
      <ChipRow label={label}>
        {choices.map((color) => {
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
      <span className="aegis-field__message">{hint}</span>
      <FieldProblem message={problem} />
    </div>
  );
}
