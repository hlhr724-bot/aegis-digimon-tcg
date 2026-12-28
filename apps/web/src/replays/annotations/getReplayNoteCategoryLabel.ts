import { ReplayNoteCategory } from "@aegis/shared/replays/annotations/ReplayNoteCategory";
import type { TranslationKey } from "@/i18n/translationTypes";

export function getReplayNoteCategoryLabel(category: ReplayNoteCategory): TranslationKey {
  return Object.values(ReplayNoteCategory).find((option) => option.value === category)!.label;
}
