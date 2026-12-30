import { useId } from "react";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { useTranslation } from "@/i18n/useTranslation";

type Props = { value: string; onChange: (value: string) => void; autoFocus?: boolean };

export function StaffNoteField({ value, onChange, autoFocus }: Props) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="aegis-field">
      <label className="aegis-field__label" htmlFor={id}>
        {t("customCards.staff.note")}
      </label>
      <textarea
        id={id}
        className="aegis-field__control"
        rows={2}
        maxLength={customCardLimits.staffNoteMaxLength}
        autoFocus={autoFocus}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
