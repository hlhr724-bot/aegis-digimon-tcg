import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

export function parseCustomRequestBody(body: unknown): Record<string, unknown> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  return body as Record<string, unknown>;
}
