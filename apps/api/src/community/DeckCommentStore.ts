import { COMMUNITY_DECK_COMMENT_LIMIT, type CommunityDeckComment } from "@aegis/shared/decks/CommunityDeckComment";
import type { AccountStore } from "#api/accounts/AccountStore";
import { isUuid } from "#api/community/CommunityDeckStore";
import { buildNotificationExcerpt } from "#api/notifications/buildNotificationExcerpt";
import { notify } from "#api/notifications/NotificationStore";
import { publishSocialChange } from "#api/social/publishSocialChange";
import type { PoolClient } from "pg";

type Viewer = { accountId: string; isAdmin: boolean };

type CommentRow = {
  id: number;
  account_id: string | null;
  display_name: string | null;
  body: string;
  created_at: string;
};

export class DeckCommentStore {
  constructor(private readonly accounts: AccountStore) {}

  async list(deckId: string, viewer?: Viewer): Promise<CommunityDeckComment[] | undefined> {
    const ownerId = await this.publicDeckOwner(deckId);
    if (ownerId === undefined) return undefined;
    const { rows } = await this.accounts.pool.query<CommentRow>(
      `SELECT c.id, c.account_id, a.display_name, c.body, c.created_at
       FROM community_deck_comments c LEFT JOIN accounts a ON a.id = c.account_id
       WHERE c.public_deck_id = $1 ORDER BY c.id DESC LIMIT $2`,
      [deckId, COMMUNITY_DECK_COMMENT_LIMIT],
    );
    const moderates = viewer !== undefined && (viewer.isAdmin || viewer.accountId === ownerId);
    return rows.toReversed().map((row) => ({
      id: row.id,
      author: row.account_id ? { id: row.account_id, displayName: row.display_name ?? "" } : null,
      body: row.body,
      createdAt: Number(row.created_at),
      canDelete: moderates || (viewer !== undefined && row.account_id === viewer.accountId),
    }));
  }

  async add(
    viewer: Viewer,
    deckId: string,
    body: string,
    at = Date.now(),
  ): Promise<CommunityDeckComment[] | undefined> {
    if (!isUuid(deckId)) return undefined;
    await this.accounts.ensureReady();
    const posted = await this.runTransaction(async (db) => {
      const { rows } = await db.query<{ account_id: string; name: string }>(
        "SELECT account_id, name FROM public_decks WHERE id=$1 AND status='public'",
        [deckId],
      );
      const deck = rows[0];
      if (!deck) return undefined;
      await db.query(
        "INSERT INTO community_deck_comments (public_deck_id, account_id, body, created_at) VALUES ($1,$2,$3,$4)",
        [deckId, viewer.accountId, body, at],
      );
      const ownerId = deck.account_id;
      const notified = await notifyDeckOwner({ db, deckId, deckName: deck.name, ownerId, viewer, body, at });
      return { ownerId, notified };
    });
    if (!posted) return undefined;
    if (posted.notified) await publishSocialChange([posted.ownerId]);
    return this.list(deckId, viewer);
  }

  async remove(viewer: Viewer, deckId: string, commentId: number): Promise<CommunityDeckComment[] | undefined> {
    const ownerId = await this.publicDeckOwner(deckId);
    if (ownerId === undefined) return undefined;
    const moderates = viewer.isAdmin || viewer.accountId === ownerId;
    const { rowCount } = await this.accounts.pool.query(
      "DELETE FROM community_deck_comments WHERE id=$1 AND public_deck_id=$2 AND ($3 OR account_id=$4)",
      [commentId, deckId, moderates, viewer.accountId],
    );
    return rowCount ? this.list(deckId, viewer) : undefined;
  }

  private async runTransaction<T>(work: (db: PoolClient) => Promise<T>): Promise<T> {
    const db = await this.accounts.pool.connect();
    try {
      await db.query("BEGIN");
      const result = await work(db);
      await db.query("COMMIT");
      return result;
    } catch (error) {
      await db.query("ROLLBACK");
      throw error;
    } finally {
      db.release();
    }
  }

  private async publicDeckOwner(deckId: string): Promise<string | undefined> {
    if (!isUuid(deckId)) return undefined;
    await this.accounts.ensureReady();
    const { rows } = await this.accounts.pool.query<{ account_id: string }>(
      "SELECT account_id FROM public_decks WHERE id=$1 AND status='public'",
      [deckId],
    );
    return rows[0]?.account_id;
  }
}

type NotifyDeckOwnerParams = {
  db: PoolClient;
  deckId: string;
  deckName: string;
  ownerId: string;
  viewer: Viewer;
  body: string;
  at: number;
};

async function notifyDeckOwner({
  db,
  deckId,
  deckName,
  ownerId,
  viewer,
  body,
  at,
}: NotifyDeckOwnerParams): Promise<boolean> {
  if (ownerId === viewer.accountId) return false;
  const blocked = await db.query("SELECT 1 FROM account_blocks WHERE blocker_id=$1 AND blocked_id=$2", [
    ownerId,
    viewer.accountId,
  ]);
  if (blocked.rows.length) return false;
  const { rows } = await db.query<{ display_name: string }>("SELECT display_name FROM accounts WHERE id=$1", [
    viewer.accountId,
  ]);
  await notify(db, {
    accountId: ownerId,
    kind: "public_deck_comment",
    subject: `deck:${deckId}`,
    payload: {
      publicDeckId: deckId,
      deckName,
      commenterId: viewer.accountId,
      commenterName: rows[0]?.display_name ?? "",
      excerpt: buildNotificationExcerpt(body),
    },
    at,
  });
  return true;
}
