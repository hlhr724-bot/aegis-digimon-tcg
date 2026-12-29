import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

export function parseCustomRevision(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  return value;
}
