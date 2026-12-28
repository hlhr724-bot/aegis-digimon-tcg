type Entry = {
  rating: number;
  queuedAt: number;
  region: string | null;
  format: string;
  slot: string;
  bestOf: number;
};
type Params = { first: Entry; second: Entry; now: number; isRematch?: boolean };

const REMATCH_WAIT_MS = 15_000;

export function canPairRankedPlayers({ first, second, now, isRematch = false }: Params): boolean {
  if (first.format !== second.format || first.slot !== second.slot || first.bestOf !== second.bestOf) {
    return false;
  }
  const waited = Math.max(0, now - first.queuedAt, now - second.queuedAt);
  if (isRematch && waited < REMATCH_WAIT_MS) {
    return false;
  }
  const spread = Math.min(400, 100 + Math.floor(waited / 10_000) * 50);
  return (
    Math.abs(first.rating - second.rating) <= spread &&
    (first.region === null || second.region === null || first.region === second.region || waited >= 30_000)
  );
}
