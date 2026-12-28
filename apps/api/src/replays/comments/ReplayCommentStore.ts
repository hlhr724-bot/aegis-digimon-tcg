import type { AccountStore } from "#api/accounts/AccountStore";
import type { Queryable } from "#api/db/migrator";
import { runFriendTransaction } from "#api/friends/runFriendTransaction";
import { buildNotificationExcerpt } from "#api/notifications/buildNotificationExcerpt";
import { notify } from "#api/notifications/NotificationStore";
import { publishSocialChange } from "#api/social/publishSocialChange";
import type { SharedReplay } from "@aegis/shared/replays";
import type { ReplayCommentThread } from "@aegis/shared/replays/comments/ReplayCommentThread";

const COMMENTS_PER_AUTHOR_LIMIT = 100;
const COMMENT_LIST_LIMIT = 2 * COMMENTS_PER_AUTHOR_LIMIT;

type ReplayAccess = {
  accessible: (accountId: string | undefined, id: string) => Promise<SharedReplay | undefined>;
};

type ThreadParams = { viewerId: string; matchId: string };
type AddParams = ThreadParams & { frameIndex: number; turn: number; body: string; at?: number };
type RemoveParams = ThreadParams & { commentId: number };
type AddCommentResult =
  | { kind: "added"; thread: ReplayCommentThread }
  | { kind: "limit_reached" }
  | { kind: "not_allowed" };
type BlockParams = { db: Queryable; accountId: string; otherId: string };

type CommentRow = {
  id: number;
  author_id: string;
  display_name: string;
  frame_index: number;
  turn: number;
  body: string;
  created_at: string;
};

async function isEitherBlocked({ db, accountId, otherId }: BlockParams): Promise<boolean> {
  const { rows } = await db.query(
    "SELECT 1 FROM account_blocks WHERE (blocker_id=$1 AND blocked_id=$2) OR (blocker_id=$2 AND blocked_id=$1)",
    [accountId, otherId],
  );
  return rows.length > 0;
}

export class ReplayCommentStore {
  constructor(
    private readonly accounts: AccountStore,
    private readonly replays: ReplayAccess,
  ) {}

  async list({ viewerId, matchId }: ThreadParams): Promise<ReplayCommentThread> {
    const opponentId = await this.findOpponent({ viewerId, matchId });
    if (!opponentId || (await isEitherBlocked({ db: this.accounts.pool, accountId: viewerId, otherId: opponentId }))) {
      return { available: false, replayId: null, comments: [] };
    }
    const { rows } = await this.accounts.pool.query<CommentRow>(
      `SELECT c.id, c.author_id, a.display_name, c.frame_index, c.turn, c.body, c.created_at
       FROM replay_comments c JOIN accounts a ON a.id = c.author_id
       WHERE c.match_id = $1 ORDER BY c.id DESC LIMIT $2`,
      [matchId, COMMENT_LIST_LIMIT],
    );
    return {
      available: true,
      replayId: await this.findReplay({ viewerId, matchId }),
      comments: rows
        .toSorted((first, second) => first.frame_index - second.frame_index || first.id - second.id)
        .map((row) => ({
          id: row.id,
          author: { id: row.author_id, displayName: row.display_name },
          frameIndex: row.frame_index,
          turn: row.turn,
          body: row.body,
          createdAt: Number(row.created_at),
          canDelete: row.author_id === viewerId,
        })),
    };
  }

  async add({ viewerId, matchId, frameIndex, turn, body, at = Date.now() }: AddParams): Promise<AddCommentResult> {
    const opponentId = await this.findOpponent({ viewerId, matchId });
    if (!opponentId) {
      return { kind: "not_allowed" };
    }
    const outcome = await runFriendTransaction<AddCommentResult["kind"]>({
      accounts: this.accounts,
      accountIds: [viewerId, opponentId],
      run: async (db) => {
        if (await isEitherBlocked({ db, accountId: viewerId, otherId: opponentId })) {
          return "not_allowed";
        }
        const count = await db.query<{ total: string }>(
          "SELECT count(*) AS total FROM replay_comments WHERE author_id=$1 AND match_id=$2",
          [viewerId, matchId],
        );
        if (Number(count.rows[0]?.total ?? 0) >= COMMENTS_PER_AUTHOR_LIMIT) {
          return "limit_reached";
        }
        await db.query(
          "INSERT INTO replay_comments (match_id,author_id,frame_index,turn,body,created_at) VALUES ($1,$2,$3,$4,$5,$6)",
          [matchId, viewerId, frameIndex, turn, body, at],
        );
        const { rows } = await db.query<{ display_name: string }>("SELECT display_name FROM accounts WHERE id=$1", [
          viewerId,
        ]);
        await notify(db, {
          accountId: opponentId,
          kind: "replay_comment",
          subject: `replay:${matchId}`,
          payload: {
            matchId,
            frameIndex,
            commenterId: viewerId,
            commenterName: rows[0]?.display_name ?? "",
            excerpt: buildNotificationExcerpt(body),
          },
          at,
        });
        return "added";
      },
    });
    if (outcome !== "added") {
      return { kind: outcome };
    }
    await publishSocialChange([opponentId]);
    return { kind: "added", thread: await this.list({ viewerId, matchId }) };
  }

  async remove({ viewerId, matchId, commentId }: RemoveParams): Promise<ReplayCommentThread | undefined> {
    await this.accounts.ensureReady();
    const { rowCount } = await this.accounts.pool.query(
      "DELETE FROM replay_comments WHERE id=$1 AND match_id=$2 AND author_id=$3",
      [commentId, matchId, viewerId],
    );
    return rowCount ? this.list({ viewerId, matchId }) : undefined;
  }

  private async findOpponent({ viewerId, matchId }: ThreadParams): Promise<string | undefined> {
    await this.accounts.ensureReady();
    const { rows } = await this.accounts.pool.query<{ player0_account_id: string; player1_account_id: string }>(
      `SELECT player0_account_id, player1_account_id FROM account_replays
       WHERE match_id=$1 AND identities_recorded AND player0_account_id IS NOT NULL AND player1_account_id IS NOT NULL
       LIMIT 1`,
      [matchId],
    );
    const seats = rows[0] ? [rows[0].player0_account_id, rows[0].player1_account_id] : [];
    return seats.includes(viewerId) ? seats.find((accountId) => accountId !== viewerId) : undefined;
  }

  private async findReplay({ viewerId, matchId }: ThreadParams): Promise<string | null> {
    const { rows } = await this.accounts.pool.query<{ id: string; account_id: string }>(
      "SELECT id, account_id FROM account_replays WHERE match_id=$1 AND saved_at IS NOT NULL ORDER BY saved_at, id",
      [matchId],
    );
    const own = rows.find((row) => row.account_id === viewerId);
    if (own) {
      return own.id;
    }
    for (const row of rows) {
      if (await this.replays.accessible(viewerId, row.id)) {
        return row.id;
      }
    }
    return null;
  }
}
