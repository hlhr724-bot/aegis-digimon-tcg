import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

type Params = { value: unknown; maxLength: number; isRequired?: boolean };

export function parseCustomText({ value, maxLength, isRequired = false }: Params): string {
  const text = typeof value === "string" ? value.replaceAll("\r\n", "\n").trim() : undefined;
  if (
    text === undefined ||
    text.length > maxLength ||
    (isRequired && text === "") ||
    /\p{C}/u.test(isRequired ? text : text.replaceAll("\n", ""))
  ) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  return text;
}
