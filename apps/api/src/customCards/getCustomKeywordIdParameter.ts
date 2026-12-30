import type { Request } from "express";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { isCustomKeywordId } from "@aegis/shared/customCards/isCustomKeywordId";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

export function getCustomKeywordIdParameter({ params }: Pick<Request, "params">): string {
  const { keywordId } = params;
  if (!isCustomKeywordId(keywordId)) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  return keywordId;
}
