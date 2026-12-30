import type { Request } from "express";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

export function getCustomDeckIdParameter({ params }: Pick<Request, "params">): string {
  const { deckId } = params;
  if (typeof deckId !== "string" || !/^[\w-]{1,64}$/.test(deckId)) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  return deckId;
}
