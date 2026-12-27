import type { ReplayNoteDetails } from "#shared/replays/annotations/ReplayNoteDetails";

export type ReplayNote = ReplayNoteDetails & {
  id: string;
  matchId: string;
  frameIndex: number;
  turn: number;
  text: string;
  createdAt: number;
  updatedAt: number;
};
