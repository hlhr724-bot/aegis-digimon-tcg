import type { ReplayPosition } from "@aegis/shared/replays/practice/ReplayPosition";

export interface SavedReplayPosition {
  id: string;
  savedAt: number;
  position: ReplayPosition;
}
