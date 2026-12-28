import type { PoolClient } from "pg";

const RETENTION_MS = 30 * 60_000;

type Params = { db: PoolClient; now: number };

export async function getLastRankedOpponents({ db, now }: Params): Promise<Map<string, string>> {
  const { rows } = await db.query<{ account_id: string; opponent_id: string }>(
    "SELECT own.account_id, other.account_id AS opponent_id FROM ranked_pairs p JOIN ranked_pair_players own ON own.pair_id=p.id JOIN ranked_pair_players other ON other.pair_id=p.id WHERE own.seat<>other.seat AND p.started_at IS NOT NULL AND p.heartbeat_at>$1 ORDER BY p.started_at",
    [now - RETENTION_MS],
  );
  return new Map(rows.map((row) => [row.account_id, row.opponent_id]));
}
