import { useMemo, useState } from "react";
import type { ReadbackValueSegment } from "@aegis/shared/customCards/script/CustomScriptReadback";
import { setCustomScriptValue } from "@aegis/shared/customCards/script/setCustomScriptValue";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { Stepper } from "@/customCards/editor/details/Stepper";
import { ChoiceList } from "@/customCards/editor/effects/ChoiceList";
import { getReadbackText } from "@/customCards/editor/effects/getReadbackText";
import { getValueLabel } from "@/customCards/editor/effects/getValueLabel";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import { Button, Field } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  script: CompiledCard;
  segment: ReadbackValueSegment;
  messages: ReadbackMessages;
  onChoose: (value: string | number | boolean) => void;
  onClose: () => void;
};

const DP_STEP = 1_000;

export function ValueDialog({ script, segment, messages, onChoose, onClose }: Props) {
  const { t } = useTranslation();
  const { allowed, path, value } = segment;
  const { number: range, text: typed } = allowed;
  const [amount, setAmount] = useState(typeof value === "number" ? value : (range?.min ?? 0));
  const [text, setText] = useState(typeof value === "string" ? value : "");
  const choices = useMemo(
    () =>
      [...(allowed.values ?? []), ...(allowed.booleans ?? [])]
        .filter((choice) => choice === value || setCustomScriptValue({ script, path, value: choice }).isValid)
        .map((choice) => ({
          choice,
          value: String(choice),
          label: getValueLabel({ segment, value: choice, messages }),
        })),
    [allowed, messages, path, script, segment, value],
  );
  const isDpAmount = Math.abs(amount) >= DP_STEP && amount % DP_STEP === 0;
  const canType = typed !== undefined;
  const typedValue = text.trim();

  return (
    <SheetDialog
      size="small"
      eyebrow={t("customCards.editor.value.now", { value: getReadbackText({ segments: [segment], messages }) })}
      title={t("customCards.editor.value.title")}
      onClose={onClose}
    >
      {range ? (
        <form
          className="cc-value-form"
          onSubmit={(event) => {
            event.preventDefault();
            onChoose(amount);
          }}
        >
          <Stepper
            label={t("customCards.editor.value.number")}
            value={amount}
            min={range.min}
            max={range.max}
            step={isDpAmount ? DP_STEP : 1}
            onChange={setAmount}
          />
          <small>{t("customCards.editor.value.range", { min: range.min, max: range.max })}</small>
          <Button type="submit">{t("customCards.editor.value.use")}</Button>
        </form>
      ) : null}
      {canType ? (
        <form
          className="cc-value-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (typedValue !== "") {
              onChoose(typedValue);
            }
          }}
        >
          <Field
            label={t("customCards.editor.value.text")}
            value={text}
            maxLength={typed.maxLength}
            autoComplete="off"
            onChange={(event) => setText(event.target.value)}
          />
          <Button type="submit" disabled={typedValue === ""}>
            {t("customCards.editor.value.use")}
          </Button>
        </form>
      ) : null}
      {choices.length > 0 ? (
        <ChoiceList
          label={t("customCards.editor.value.choices")}
          choices={choices}
          selected={String(value)}
          onChoose={(chosen) => {
            const match = choices.find((choice) => choice.value === chosen);
            if (match) {
              onChoose(match.choice);
            }
          }}
        />
      ) : null}
    </SheetDialog>
  );
}
