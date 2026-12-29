import type { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { AccountApiError } from "@/account/client";
import type { TranslationKey } from "@/i18n/translationTypes";

const ERROR_KEYS: Record<CustomCardsError, TranslationKey> = {
  not_available: "customCards.error.notAvailable",
  invalid_request: "customCards.error.invalidRequest",
  invalid_facts: "customCards.error.invalidFacts",
  set_not_found: "customCards.error.setNotFound",
  card_changed: "customCards.error.cardChanged",
  card_not_found: "customCards.error.cardNotFound",
  deck_not_found: "customCards.error.deckNotFound",
  build_not_found: "customCards.error.buildNotFound",
  image_not_found: "customCards.error.imageNotFound",
  limit_reached: "customCards.error.limitReached",
  name_not_allowed: "customCards.error.nameNotAllowed",
  set_code_locked: "customCards.error.setCodeLocked",
  set_blocked: "customCards.error.setBlocked",
  invalid_image: "customCards.error.invalidImage",
  image_too_large: "customCards.error.imageTooLarge",
  script_too_large: "customCards.error.scriptTooLarge",
  not_published: "customCards.error.notPublished",
  own_set: "customCards.error.ownSet",
};

const ERROR_KEY_BY_CODE = new Map<string | undefined, TranslationKey>(Object.entries(ERROR_KEYS));

export function getCustomCardsErrorKey(error: unknown): TranslationKey {
  const code = error instanceof AccountApiError ? error.code : undefined;
  return ERROR_KEY_BY_CODE.get(code) ?? "customCards.error.generic";
}
