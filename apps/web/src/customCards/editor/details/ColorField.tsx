import type { CardColor } from "@aegis/shared/schema/enums";
import { Chip } from "@/customCards/components/Chip";
import { ChipRow } from "@/customCards/components/ChipRow";
import { FieldProblem } from "@/customCards/editor/details/FieldProblem";
import { customCardFrameFills } from "@/customCards/face/customCardFrameFills";
import { getCustomCardFrameColors } from "@/customCards/face/getCustomCardFrameColors";
import { getTemplateInk } from "@/customCards/face/getTemplateInk";
import { Icons } from "@/design/icons";
import { ColorDot } from "@/design/primitives";
import { COLOR_KEYS } from "@/design/theme";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  label: string;
  hint: string;
  colors: readonly CardColor[];
  maxColors: number;
  swatches?: boolean;
  choices?: readonly CardColor[];
  problem: string | undefined;
  onChange: (colors: CardColor[]) => void;
};

const ALL_COLORS = COLOR_KEYS as readonly CardColor[];

export function ColorField({
  label,
  hint,
  colors,
  maxColors,
  choices = ALL_COLORS,
  swatches,
  problem,
  onChange,
}: Props) {
  const { t } = useTranslation();
  const isFull = colors.length >= maxColors;
  return (
    <>
      <div className={swatches ? "cc-design-colors" : "aegis-field"} title={swatches ? hint : undefined}>
        <span className="aegis-field__label">{label}</span>
        <ChipRow label={label}>
          {choices.map((color) => {
            const isSelected = colors.includes(color);
            const name = t(`game.color.${color as (typeof COLOR_KEYS)[number]}`);
            function toggleColor() {
              onChange(isSelected ? colors.filter((other) => other !== color) : [...colors, color]);
            }
            if (swatches) {
              const frameColors = getCustomCardFrameColors([color]);
              return (
                <button
                  type="button"
                  aria-pressed={isSelected}
                  key={color}
                  title={name}
                  aria-label={name}
                  disabled={isFull && !isSelected}
                  onClick={toggleColor}
                >
                  <span
                    style={{
                      backgroundColor: customCardFrameFills[frameColors[0]!],
                      color: getTemplateInk(frameColors).fill,
                    }}
                  >
                    {isSelected ? <Icons.Check size={16} /> : null}
                  </span>
                </button>
              );
            }
            return (
              <Chip
                key={color}
                selected={isSelected}
                disabled={isFull && !isSelected}
                leading={<ColorDot color={color} size={10} />}
                onClick={toggleColor}
              >
                {name}
              </Chip>
            );
          })}
        </ChipRow>
        <span className="aegis-field__message">{hint}</span>
        {swatches ? (
          <span className="cc-color-count" aria-hidden="true">
            {colors.length}/{maxColors}
          </span>
        ) : null}
        {swatches ? null : <FieldProblem message={problem} />}
      </div>
      {swatches ? <FieldProblem message={problem} /> : null}
    </>
  );
}
