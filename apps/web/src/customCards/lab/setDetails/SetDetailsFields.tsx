import { useId } from "react";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { isCustomSetCode } from "@aegis/shared/customCards/isCustomSetCode";
import type { SetDetails, SetDetailsErrors } from "@/customCards/lab/setDetails/SetDetails";
import { Field } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/setDetails/setDetails.css";

type Props = {
  details: SetDetails;
  errors: SetDetailsErrors;
  isCodeLocked?: boolean;
  onChange: (change: Partial<SetDetails>) => void;
};

export function SetDetailsFields({ details, errors, isCodeLocked = false, onChange }: Props) {
  const { t } = useTranslation();
  const descriptionId = useId();
  const exampleCode = isCustomSetCode(details.setCode) ? details.setCode : "ABC";
  return (
    <div className="cc-set-fields">
      <Field
        label={t("cardLab.form.name")}
        value={details.name}
        maxLength={customCardLimits.setNameMaxLength}
        placeholder={t("cardLab.form.namePlaceholder")}
        autoComplete="off"
        hint={t("cardLab.form.nameHint")}
        error={errors.name && t(errors.name)}
        onChange={(event) => onChange({ name: event.target.value })}
      />
      <Field
        className="cc-set-fields__code"
        label={t("cardLab.form.code")}
        value={details.setCode}
        maxLength={customCardLimits.setCodeMaxLength}
        autoComplete="off"
        readOnly={isCodeLocked}
        hint={
          isCodeLocked ? t("cardLab.form.codeLocked") : t("cardLab.form.codeHint", { number: `${exampleCode}-001` })
        }
        error={errors.setCode && t(errors.setCode)}
        onChange={(event) => onChange({ setCode: event.target.value.toUpperCase().replace(/[^A-Z]/g, "") })}
      />
      <div className="aegis-field cc-set-fields__description">
        <label className="aegis-field__label" htmlFor={descriptionId}>
          {t("cardLab.form.description")}
        </label>
        <output aria-hidden="true">
          {details.description.length}/{customCardLimits.setDescriptionMaxLength}
        </output>
        <textarea
          id={descriptionId}
          className="aegis-field__control"
          rows={3}
          maxLength={customCardLimits.setDescriptionMaxLength}
          aria-describedby={`${descriptionId}-hint`}
          value={details.description}
          onChange={(event) => onChange({ description: event.target.value })}
        />
        <span id={`${descriptionId}-hint`} className="aegis-field__message">
          {t("cardLab.form.descriptionHint")}
        </span>
      </div>
    </div>
  );
}
