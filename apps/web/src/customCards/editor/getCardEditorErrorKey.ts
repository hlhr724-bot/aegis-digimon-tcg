import { AccountApiError } from "@/account/client";
import { getCustomCardsErrorKey } from "@/customCards/api/getCustomCardsErrorKey";
import { CustomCardImageError } from "@/customCards/face/CustomCardImageError";
import { getCustomCardImageErrorKey } from "@/customCards/face/getCustomCardImageErrorKey";
import type { TranslationKey } from "@/i18n/translationTypes";

const ROUTE_ERROR_KEYS = new Map<string | undefined, TranslationKey>([
  ["nsfw_image", "customCards.editor.imageError.notAllowed"],
  ["moderation_unavailable", "customCards.editor.imageError.checkUnavailable"],
  ["too_many_requests", "customCards.editor.error.tooManyRequests"],
  ["authentication_required", "customCards.editor.error.signedOut"],
]);

export function getCardEditorErrorKey(error: unknown): TranslationKey {
  if (error instanceof CustomCardImageError) {
    return getCustomCardImageErrorKey(error);
  }
  const code = error instanceof AccountApiError ? error.code : undefined;
  return ROUTE_ERROR_KEYS.get(code) ?? getCustomCardsErrorKey(error);
}
