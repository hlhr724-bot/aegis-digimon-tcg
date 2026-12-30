import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { isCustomSetCode } from "@aegis/shared/customCards/isCustomSetCode";
import type { SetDetails, SetDetailsErrors } from "@/customCards/lab/setDetails/SetDetails";
import type { TranslationKey } from "@/i18n/translationTypes";

function getSetCodeError(setCode: string): TranslationKey | undefined {
  if (setCode.length < customCardLimits.setCodeMinLength || setCode.length > customCardLimits.setCodeMaxLength) {
    return "cardLab.form.codeInvalid";
  }
  return isCustomSetCode(setCode) ? undefined : "cardLab.form.codeOfficial";
}

export function getSetDetailsErrors({ name, setCode }: SetDetails): SetDetailsErrors {
  const setCodeError = getSetCodeError(setCode);
  return {
    ...(!name.trim() && { name: "cardLab.form.nameMissing" }),
    ...(setCodeError && { setCode: setCodeError }),
  };
}
