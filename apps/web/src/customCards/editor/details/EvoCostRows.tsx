import type { EvoCost } from "@aegis/shared/cards/types";
import type { CustomCardFactsProblem } from "@aegis/shared/customCards/CustomCardFactsProblem";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CardColor } from "@aegis/shared/schema/enums";
import { FieldProblem } from "@/customCards/editor/details/FieldProblem";
import { getFactsProblem } from "@/customCards/editor/details/getFactsProblem";
import { getFactsProblemMessage } from "@/customCards/editor/details/getFactsProblemMessage";
import { Stepper } from "@/customCards/editor/details/Stepper";
import { Icons } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import { COLOR_KEYS } from "@/design/theme";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  costs: readonly EvoCost[];
  colors: readonly CardColor[];
  level: number;
  problems: readonly CustomCardFactsProblem[];
  onChange: (costs: EvoCost[]) => void;
};

export function EvoCostRows({ costs, colors, level, problems, onChange }: Props) {
  const { t } = useTranslation();

  function addCost() {
    const atLevel = costs.filter((cost) => cost.level === level);
    const choices = [...colors, ...(COLOR_KEYS as readonly CardColor[])];
    const color = choices.find((choice) => !atLevel.some((cost) => cost.color === choice)) ?? CardColor.Red;
    const memoryCost = atLevel.at(-1)?.memoryCost ?? 2;
    onChange([...costs, { color, level, memoryCost }]);
  }

  function changeCost(index: number, change: Partial<EvoCost>) {
    onChange(costs.map((cost, position) => (position === index ? { ...cost, ...change } : cost)));
  }

  return (
    <div className="cc-evo-costs">
      {costs.map((cost, index) => (
        <fieldset key={index}>
          <legend className="aegis-sr-only">{t("customCards.editor.evo.row", { number: index + 1 })}</legend>
          <label className="aegis-field">
            <span className="aegis-field__label">{t("customCards.editor.evo.from")}</span>
            <select
              className="aegis-field__control"
              value={cost.color}
              onChange={(event) => changeCost(index, { color: event.target.value as CardColor })}
            >
              {COLOR_KEYS.map((color) => (
                <option key={color} value={color}>
                  {t(`game.color.${color}`)}
                </option>
              ))}
            </select>
          </label>
          <Stepper
            label={t("customCards.editor.details.level")}
            value={cost.level}
            min={customCardLimits.evoLevelMin}
            max={customCardLimits.evoLevelMax}
            onChange={(nextLevel) => changeCost(index, { level: nextLevel })}
          />
          <Stepper
            label={t("customCards.editor.evo.cost")}
            value={cost.memoryCost}
            min={0}
            max={customCardLimits.evoMemoryCostMax}
            onChange={(memoryCost) => changeCost(index, { memoryCost })}
          />
          <IconButton
            variant="ghost"
            label={t("customCards.editor.evo.remove", { number: index + 1 })}
            onClick={() => onChange(costs.filter((_, position) => position !== index))}
          >
            <Icons.X size={18} />
          </IconButton>
          <FieldProblem
            message={getFactsProblemMessage({ problem: getFactsProblem({ problems, field: "evoCosts", index }), t })}
          />
        </fieldset>
      ))}
      {costs.length < customCardLimits.evoCostsMax ? (
        <Button variant="secondary" size="sm" icon={Icons.Plus} onClick={addCost}>
          {t("customCards.editor.evo.add")}
        </Button>
      ) : null}
    </div>
  );
}
