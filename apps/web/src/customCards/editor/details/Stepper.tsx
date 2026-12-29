import { useId, useState } from "react";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/details/details.css";

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  readOnly?: boolean;
  onChange: (value: number) => void;
};

export function Stepper({ label, value, min, max, step = 1, readOnly = false, onChange }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [typedText, setTypedText] = useState<string>();

  function changeBy(difference: number) {
    setTypedText(undefined);
    onChange(Math.min(max, Math.max(min, value + difference)));
  }

  function typeValue(text: string) {
    setTypedText(text);
    const typed = Number(text);
    if (text.trim() !== "" && Number.isInteger(typed) && typed >= min && typed <= max && typed % step === 0) {
      onChange(typed);
    }
  }

  return (
    <div className="cc-stepper">
      <label htmlFor={id}>{label}</label>
      <div>
        <button
          type="button"
          aria-label={t("customCards.editor.stepper.less", { label })}
          disabled={readOnly || value <= min}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => changeBy(-step)}
        >
          −
        </button>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          readOnly={readOnly}
          value={typedText ?? String(value)}
          onFocus={(event) => event.currentTarget.select()}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === "Escape") {
              event.currentTarget.blur();
            }
          }}
          onChange={(event) => typeValue(event.target.value)}
          onBlur={() => setTypedText(undefined)}
        />
        <button
          type="button"
          aria-label={t("customCards.editor.stepper.more", { label })}
          disabled={readOnly || value >= max}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => changeBy(step)}
        >
          <Icons.Plus size={16} />
        </button>
      </div>
    </div>
  );
}
