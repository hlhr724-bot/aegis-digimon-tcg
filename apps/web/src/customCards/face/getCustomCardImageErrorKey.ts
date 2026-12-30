import { CustomCardImageError } from "@/customCards/face/CustomCardImageError";
import type { CustomCardImageProblem } from "@/customCards/face/CustomCardImageProblem";
import type { TranslationKey } from "@/i18n/translationTypes";

const ERROR_KEYS: Record<CustomCardImageProblem, TranslationKey> = {
  unsupportedType: "customCards.editor.imageError.unsupportedType",
  unreadable: "customCards.editor.imageError.unreadable",
  tooLarge: "customCards.editor.imageError.tooLarge",
  renderFailed: "customCards.editor.imageError.renderFailed",
};

export function getCustomCardImageErrorKey(error: unknown): TranslationKey {
  return error instanceof CustomCardImageError ? ERROR_KEYS[error.reason] : ERROR_KEYS.renderFailed;
}
