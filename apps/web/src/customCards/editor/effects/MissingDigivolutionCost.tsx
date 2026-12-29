import { addPrintedDigivolutionCost } from "@aegis/shared/customCards/addPrintedDigivolutionCost";
import type { ScriptNumberRange } from "@aegis/shared/customCards/script/ScriptGrammar";
import { useState } from "react";
import { Icons } from "@/design/icons";
import { Button, Field } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { text: string; range: ScriptNumberRange; disabled: boolean; onUse: (wording: string) => void };

export function MissingDigivolutionCost({ text, range: { min, max }, disabled, onUse }: Props) {
  const { t } = useTranslation();
  const [value, setValue] = useState("");
  const fixed = min === max;
  const cost = fixed ? min : Number(value);
  const isValid = fixed || (/^\d+$/.test(value) && cost >= min && cost <= max);
  const wording = isValid ? addPrintedDigivolutionCost({ text, cost }) : undefined;
  return (
    <div className="cc-missing-evo-cost">
      {wording ? <strong aria-live="polite">{wording}</strong> : null}
      {fixed ? null : (
        <Field
          label={t("customCards.editor.evo.cost")}
          inputMode="numeric"
          type="number"
          min={min}
          max={max}
          disabled={disabled}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          error={value && !isValid ? t("customCards.editor.problem.outOfRange") : undefined}
        />
      )}
      <Button
        variant="secondary"
        icon={Icons.Plus}
        disabled={disabled || !wording}
        onClick={() => {
          if (wording) {
            onUse(wording);
          }
        }}
      >
        {t("customCards.editor.evo.add")}
      </Button>
    </div>
  );
}
