import type { ReplayNoteCategory } from "#shared/replays/annotations/ReplayNoteCategory";

export type ReplayNoteDetails = {
  title: string | null;
  category: ReplayNoteCategory | null;
  endFrameIndex: number | null;
};
