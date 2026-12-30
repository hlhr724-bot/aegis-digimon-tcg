import { SuggestionStatus } from "@/customCards/editor/effects/SuggestionStatus";
import type { TranslationKey } from "@/i18n/translationTypes";

export function getUnreadTextKey(status: SuggestionStatus): TranslationKey {
  return status === SuggestionStatus.LOADING.value
    ? "customCards.editor.suggestion.loading"
    : "customCards.editor.confirm.needsReading";
}
