import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CustomCardFactsProblem } from "@aegis/shared/customCards/CustomCardFactsProblem";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { CardTextField } from "@/customCards/editor/details/CardTextField";
import { getFactsProblem } from "@/customCards/editor/details/getFactsProblem";
import { getFactsProblemMessage } from "@/customCards/editor/details/getFactsProblemMessage";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  facts: CustomCardFacts;
  problems: readonly CustomCardFactsProblem[];
  onChange: (change: Partial<CustomCardFacts>) => void;
};

export function CardTextFields({ facts, problems, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <div className="cc-text-fields">
      {Object.values(CustomTextSection).map(({ value, textKey }) => (
        <CardTextField
          key={value}
          section={value}
          text={facts[textKey] ?? ""}
          problem={getFactsProblemMessage({ problem: getFactsProblem({ problems, field: textKey }), t })}
          onChange={(text) => onChange({ [textKey]: text })}
        />
      ))}
    </div>
  );
}
