import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { CustomCardsRouteError } from "#api/customCards/CustomCardsRouteError";

const statuses: Record<CustomCardsFailure["code"], number> = {
  [CustomCardsError.NOT_AVAILABLE.value]: 404,
  [CustomCardsError.INVALID_REQUEST.value]: 400,
  [CustomCardsError.INVALID_FACTS.value]: 422,
  [CustomCardsError.INVALID_KEYWORD.value]: 422,
  [CustomCardsError.KEYWORD_NOT_FOUND.value]: 404,
  [CustomCardsError.SET_NOT_FOUND.value]: 404,
  [CustomCardsError.SET_CHANGED.value]: 409,
  [CustomCardsError.CARD_CHANGED.value]: 409,
  [CustomCardsError.CARD_NOT_FOUND.value]: 404,
  [CustomCardsError.CARD_NUMBER_TAKEN.value]: 409,
  [CustomCardsError.CARD_NUMBER_LOCKED.value]: 409,
  [CustomCardsError.DECK_NOT_FOUND.value]: 404,
  [CustomCardsError.BUILD_NOT_FOUND.value]: 404,
  [CustomCardsError.IMAGE_NOT_FOUND.value]: 404,
  [CustomCardsError.LIMIT_REACHED.value]: 409,
  [CustomCardsError.NAME_NOT_ALLOWED.value]: 422,
  [CustomCardsError.SET_CODE_LOCKED.value]: 409,
  [CustomCardsError.SET_BLOCKED.value]: 409,
  [CustomCardsError.INVALID_IMAGE.value]: 400,
  [CustomCardsError.IMAGE_TOO_LARGE.value]: 413,
  [CustomCardsError.SCRIPT_TOO_LARGE.value]: 413,
  [CustomCardsError.NOT_PUBLISHED.value]: 409,
  [CustomCardsError.OWN_SET.value]: 403,
  [CustomCardsError.COPY_NOT_ALLOWED.value]: 403,
  [CustomCardsError.REPORTS_CHANGED.value]: 409,
  [CustomCardsRouteError.AUTHENTICATION_REQUIRED.value]: 401,
  [CustomCardsRouteError.ADMIN_REQUIRED.value]: 403,
  [CustomCardsRouteError.TOO_MANY_REQUESTS.value]: 429,
  [CustomCardsRouteError.NSFW_IMAGE.value]: 422,
  [CustomCardsRouteError.MODERATION_UNAVAILABLE.value]: 503,
};

export function getCustomCardsFailureStatus({ code }: CustomCardsFailure): number {
  return statuses[code];
}
