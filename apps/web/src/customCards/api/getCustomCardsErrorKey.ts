import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { AccountApiError } from "@/account/client";
import type { TranslationKey } from "@/i18n/translationTypes";

const ERROR_KEYS: Record<CustomCardsError, TranslationKey> = {
  [CustomCardsError.NOT_AVAILABLE.value]: "customCards.error.notAvailable",
  [CustomCardsError.INVALID_REQUEST.value]: "customCards.error.invalidRequest",
  [CustomCardsError.INVALID_FACTS.value]: "customCards.error.invalidFacts",
  [CustomCardsError.SET_NOT_FOUND.value]: "customCards.error.setNotFound",
  [CustomCardsError.SET_CHANGED.value]: "customCards.error.setChanged",
  [CustomCardsError.CARD_CHANGED.value]: "customCards.error.cardChanged",
  [CustomCardsError.CARD_NOT_FOUND.value]: "customCards.error.cardNotFound",
  [CustomCardsError.DECK_NOT_FOUND.value]: "customCards.error.deckNotFound",
  [CustomCardsError.BUILD_NOT_FOUND.value]: "customCards.error.buildNotFound",
  [CustomCardsError.IMAGE_NOT_FOUND.value]: "customCards.error.imageNotFound",
  [CustomCardsError.LIMIT_REACHED.value]: "customCards.error.limitReached",
  [CustomCardsError.NAME_NOT_ALLOWED.value]: "customCards.error.nameNotAllowed",
  [CustomCardsError.SET_CODE_LOCKED.value]: "customCards.error.setCodeLocked",
  [CustomCardsError.SET_BLOCKED.value]: "customCards.error.setBlocked",
  [CustomCardsError.INVALID_IMAGE.value]: "customCards.error.invalidImage",
  [CustomCardsError.IMAGE_TOO_LARGE.value]: "customCards.error.imageTooLarge",
  [CustomCardsError.SCRIPT_TOO_LARGE.value]: "customCards.error.scriptTooLarge",
  [CustomCardsError.NOT_PUBLISHED.value]: "customCards.error.notPublished",
  [CustomCardsError.OWN_SET.value]: "customCards.error.ownSet",
  [CustomCardsError.COPY_NOT_ALLOWED.value]: "customCards.error.copyNotAllowed",
  [CustomCardsError.REPORTS_CHANGED.value]: "customCards.error.reportsChanged",
  [CustomCardsError.CARD_NUMBER_TAKEN.value]: "customCards.error.cardNumberTaken",
  [CustomCardsError.CARD_NUMBER_LOCKED.value]: "customCards.error.cardNumberLocked",
  [CustomCardsError.INVALID_KEYWORD.value]: "customCards.error.invalidKeyword",
  [CustomCardsError.KEYWORD_NOT_FOUND.value]: "customCards.error.keywordNotFound",
};

const ERROR_KEY_BY_CODE = new Map<string | undefined, TranslationKey>(Object.entries(ERROR_KEYS));

export function getCustomCardsErrorKey(error: unknown): TranslationKey {
  const code = error instanceof AccountApiError ? error.code : undefined;
  return ERROR_KEY_BY_CODE.get(code) ?? "customCards.error.generic";
}
