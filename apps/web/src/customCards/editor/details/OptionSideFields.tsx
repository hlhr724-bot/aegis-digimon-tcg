import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CustomCardFactsProblem } from "@aegis/shared/customCards/CustomCardFactsProblem";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { ColorField } from "@/customCards/editor/details/ColorField";
import { FormSection } from "@/customCards/editor/details/FormSection";
import { getFactsProblem } from "@/customCards/editor/details/getFactsProblem";
import { getFactsProblemMessage } from "@/customCards/editor/details/getFactsProblemMessage";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";
import { keepOptionColors } from "@/customCards/editor/draft/keepOptionColors";
import { Field, Switch } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  facts: CustomCardFacts;
  problems: readonly CustomCardFactsProblem[];
  onChange: (change: Partial<CustomCardFacts>) => void;
};

const NO_OPTION_SIDE = { optionName: undefined, optionEffectText: undefined, optionColors: undefined };

export function OptionSideFields({ facts, problems, onChange }: Props) {
  const { t } = useTranslation();
  const isDual = isDualDraft(facts);
  const { colors, optionName = "", optionColors = [] } = facts;
  const getMessage = (field: keyof CustomCardFacts) =>
    getFactsProblemMessage({ problem: getFactsProblem({ problems, field }), t });

  return (
    <FormSection title={t("customCards.editor.details.optionSide")}>
      <Switch
        checked={isDual}
        label={t("customCards.editor.details.isDual")}
        description={t("customCards.editor.details.isDualHint")}
        onChange={(isOn) =>
          onChange(
            isOn
              ? { optionName: "", optionEffectText: "", optionColors: keepOptionColors({ colors }) }
              : NO_OPTION_SIDE,
          )
        }
      />
      {isDual ? (
        <>
          <Field
            label={t("customCards.editor.details.optionName")}
            name="option-name"
            value={optionName}
            maxLength={customCardLimits.cardNameMaxLength}
            autoComplete="off"
            error={getMessage("optionName")}
            onChange={(event) => onChange({ optionName: event.target.value })}
          />
          <ColorField
            label={t("customCards.editor.details.optionColors")}
            hint={`${t("customCards.editor.details.optionColorsHint")} ${t("customCards.editor.details.colorsHint", { limit: customCardLimits.optionColorsMax })}`}
            colors={optionColors}
            maxColors={customCardLimits.optionColorsMax}
            choices={colors}
            problem={getMessage("optionColors")}
            onChange={(next) => onChange({ optionColors: next })}
          />
        </>
      ) : null}
    </FormSection>
  );
}
