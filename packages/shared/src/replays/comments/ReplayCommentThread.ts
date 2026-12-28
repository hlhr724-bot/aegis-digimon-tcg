import type { ReplayComment } from "#shared/replays/comments/ReplayComment";

export type ReplayCommentThread = {
  available: boolean;
  replayId: string | null;
  comments: ReplayComment[];
};
