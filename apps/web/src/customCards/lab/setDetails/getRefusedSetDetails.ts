import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { SetDetailsErrors } from "@/customCards/lab/setDetails/SetDetails";
import { hasCustomCardsError } from "@/customCards/lab/shared/hasCustomCardsError";

export function getRefusedSetDetails(error: unknown): SetDetailsErrors {
  if (hasCustomCardsError({ error, code: CustomCardsError.NAME_NOT_ALLOWED.value })) {
    return { name: "cardLab.form.textNotAllowed" };
  }
  if (hasCustomCardsError({ error, code: CustomCardsError.SET_CODE_LOCKED.value })) {
    return { setCode: "cardLab.form.codeLocked" };
  }
  return {};
}
