import { ReplayNoteCategory } from "#shared/replays/annotations/ReplayNoteCategory";

export function isReplayNoteCategory(value: unknown): value is ReplayNoteCategory {
  return Object.values(ReplayNoteCategory).some((category) => category.value === value);
}
