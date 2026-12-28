import type { AccountStore } from "#api/accounts/AccountStore";
import { UNIDENTIFIED_ARCHETYPE } from "#api/ranked/archetypes/UNIDENTIFIED_ARCHETYPE";
import type { RankedCardUsage } from "@aegis/shared/ranked/RankedCardUsage";
import {
  MAX_CARD_USAGE_CARDS,
  MIN_CARD_USAGE_PLAYERS,
  MIN_PLAYERS_PER_CARD,
} from "@aegis/shared/ranked/rankedCardUsageLimits";

type Params = { archetype: string; format: string; seasonId: number };
type LatestDeckRow = { main_deck: string[]; egg_deck: string[] };

export class RankedCardUsageStore {
  constructor(private readonly accounts: AccountStore) {}

  async getCardUsage({ archetype, format, seasonId }: Params): Promise<RankedCardUsage[]> {
    if (archetype === UNIDENTIFIED_ARCHETYPE) {
      return [];
    }
    await this.accounts.ensureReady();
    const { rows: latestDecks } = await this.accounts.pool.query<LatestDeckRow>(
      `SELECT DISTINCT ON (d.account_id) d.account_id,d.main_deck,d.egg_deck
       FROM ranked_pairs p
       JOIN competitive_match_facts f ON f.match_id=p.result_id::text
       JOIN match_deck_snapshots d ON d.match_id=p.result_id AND d.account_id=f.account_id
       WHERE p.season_id=$1 AND p.voided_at IS NULL AND f.origin='ranked' AND f.format=$2 AND f.archetype=$3
       ORDER BY d.account_id,f.finished_at DESC,d.match_id`,
      [seasonId, format, archetype],
    );
    if (latestDecks.length < MIN_CARD_USAGE_PLAYERS) {
      return [];
    }
    const playersByCard = new Map<string, number>();
    for (const deck of latestDecks) {
      for (const cardId of new Set([...deck.main_deck, ...deck.egg_deck])) {
        playersByCard.set(cardId, (playersByCard.get(cardId) ?? 0) + 1);
      }
    }
    return [...playersByCard]
      .filter(([, players]) => players >= MIN_PLAYERS_PER_CARD)
      .sort(([firstId, first], [secondId, second]) => second - first || firstId.localeCompare(secondId))
      .slice(0, MAX_CARD_USAGE_CARDS)
      .map(([cardId, players]) => ({ cardId, usage: players / latestDecks.length }));
  }
}
