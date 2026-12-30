import type { Request } from "express";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { isCustomSetId } from "@aegis/shared/customCards/isCustomSetId";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

export function getCustomSetIdParameter({ params }: Pick<Request, "params">): string {
  const { setId } = params;
  if (!isCustomSetId(setId)) {
    throw new CustomCardsFailure(CustomCardsError.SET_NOT_FOUND.value);
  }
  return setId;
}
