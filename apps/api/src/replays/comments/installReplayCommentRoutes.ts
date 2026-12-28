import type { Express, NextFunction, Request, Response } from "express";
import type { AuthSession } from "#api/accounts/AccountStore";
import { reviewDeckComment } from "#api/community/reviewDeckComment";
import { tokenBucketLimiter } from "#api/http/rateLimit";
import { parseReplayMoment } from "#api/replays/annotations/parseReplayMoment";
import type { ReplayCommentStore } from "#api/replays/comments/ReplayCommentStore";
import { isReplayMatchId } from "@aegis/shared/replays/annotations/isReplayMatchId";
import { normalizeReplayNoteText } from "@aegis/shared/replays/annotations/normalizeReplayNoteText";

type Params = {
  app: Express;
  store: ReplayCommentStore;
  session: (req: Request) => Promise<AuthSession | undefined>;
};
type Context = { req: Request; res: Response; viewerId: string; matchId: string };

export function installReplayCommentRoutes({ app, store, session }: Params): void {
  const requestLimit = tokenBucketLimiter({ capacity: 30, refillMs: 2000 });
  const commentLimit = tokenBucketLimiter({ capacity: 5, refillMs: 20_000 });

  const route =
    (work: (context: Context) => Promise<void>) => async (req: Request, res: Response, next: NextFunction) => {
      res.setHeader("Cache-Control", "private, no-store");
      try {
        const viewerId = (await session(req))?.account.id;
        if (!viewerId) {
          res.status(401).json({ error: "authentication_required" });
          return;
        }
        if (!requestLimit(viewerId)) {
          res.status(429).json({ error: "too_many_requests" });
          return;
        }
        const matchId = String(req.params.matchId ?? "");
        if (!isReplayMatchId(matchId)) {
          res.sendStatus(404);
          return;
        }
        await work({ req, res, viewerId, matchId });
      } catch (error) {
        next(error);
      }
    };

  app.get(
    "/replays/comments/:matchId",
    route(async ({ res, viewerId, matchId }) => {
      res.json(await store.list({ viewerId, matchId }));
    }),
  );

  app.post(
    "/replays/comments/:matchId",
    route(async ({ req, res, viewerId, matchId }) => {
      const moment = parseReplayMoment(req.body ?? {});
      if (!moment) {
        res.status(400).json({ error: "invalid_moment" });
        return;
      }
      const raw: unknown = req.body?.body;
      const review = reviewDeckComment({ raw: typeof raw === "string" ? normalizeReplayNoteText(raw) : raw });
      if (!review.allowed) {
        res.status(review.error === "comment_not_allowed" ? 422 : 400).json({ error: review.error });
        return;
      }
      if (!commentLimit(viewerId)) {
        res.status(429).json({ error: "too_many_requests" });
        return;
      }
      const result = await store.add({ viewerId, matchId, ...moment, body: review.body });
      if (result.kind === "limit_reached") {
        res.status(409).json({ error: "limit_reached" });
        return;
      }
      if (result.kind === "not_allowed") {
        res.status(403).json({ error: "not_allowed" });
        return;
      }
      res.status(201).json(result.thread);
    }),
  );

  app.delete(
    "/replays/comments/:matchId/:commentId",
    route(async ({ req, res, viewerId, matchId }) => {
      const commentId = Number(req.params.commentId);
      const thread =
        Number.isInteger(commentId) && commentId > 0 && commentId <= 2_147_483_647
          ? await store.remove({ viewerId, matchId, commentId })
          : undefined;
      if (!thread) {
        res.status(404).json({ error: "comment_not_found" });
        return;
      }
      res.json(thread);
    }),
  );
}
