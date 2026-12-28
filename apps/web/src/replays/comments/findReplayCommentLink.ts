import { buildReplayMomentLink } from "@/replays/annotations/buildReplayMomentLink";
import { replayCommentApi } from "@/replays/comments/replayCommentApi";

type Params = { matchId: string; frameIndex: number };

export async function findReplayCommentLink({ matchId, frameIndex }: Params): Promise<string> {
  const thread = await replayCommentApi.list(matchId).catch(() => undefined);
  return buildReplayMomentLink({ replayId: thread?.replayId ?? matchId, index: frameIndex });
}
