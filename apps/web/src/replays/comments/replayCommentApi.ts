import type { ReplayCommentThread } from "@aegis/shared/replays/comments/ReplayCommentThread";
import { request } from "@/account/client";

type CommentInput = { frameIndex: number; turn: number; body: string };

const threadPath = (matchId: string) => `/replays/comments/${encodeURIComponent(matchId)}`;

export const replayCommentApi = {
  list: (matchId: string) => request<ReplayCommentThread>(threadPath(matchId)),
  add: (matchId: string, input: CommentInput) =>
    request<ReplayCommentThread>(threadPath(matchId), { method: "POST", body: JSON.stringify(input) }),
  remove: (matchId: string, commentId: number) =>
    request<ReplayCommentThread>(`${threadPath(matchId)}/${commentId}`, { method: "DELETE" }),
};
