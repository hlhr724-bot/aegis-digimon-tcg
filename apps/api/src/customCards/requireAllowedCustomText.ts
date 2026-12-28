import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { hasBlockedCommunityText } from "#api/community/hasBlockedCommunityText";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

export function requireAllowedCustomText(texts: readonly (string | undefined)[]): void {
  if (texts.some((text) => text && hasBlockedCommunityText(text))) {
    throw new CustomCardsFailure(CustomCardsError.NAME_NOT_ALLOWED.value);
  }
}
