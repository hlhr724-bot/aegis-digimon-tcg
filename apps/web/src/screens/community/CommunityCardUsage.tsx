import type { DeckFormat } from "@aegis/shared/deckFormat";
import type { RankedCardUsage } from "@aegis/shared/ranked/RankedCardUsage";
import { MIN_CARD_USAGE_PLAYERS, MIN_PLAYERS_PER_CARD } from "@aegis/shared/ranked/rankedCardUsageLimits";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import { formatRankedWinrate } from "@/ranked/formatRankedWinrate";
import { useRankedRequest } from "@/ranked/useRankedRequest";
import { DeckGuideCardChip } from "@/screens/community/DeckGuideCardChip";

type CommunityCardUsageParams = {
  seasonId: number;
  format: DeckFormat;
  archetype: string;
};

export function CommunityCardUsage({ seasonId, format, archetype }: CommunityCardUsageParams) {
  const { t, locale } = useTranslation();
  const query = new URLSearchParams({ season: String(seasonId), format, archetype });
  const { data, error, refresh } = useRankedRequest<RankedCardUsage[]>(`/ranked/meta/cards?${query}`, { poll: false });
  if (error) {
    return (
      <div className="community-empty" role="alert">
        <p>{t("ranked.season.error")}</p>
        <Button size="sm" variant="secondary" onClick={refresh}>
          {t("ranked.season.retry")}
        </Button>
      </div>
    );
  }
  if (!data) {
    return <p role="status">{t("common.loading")}</p>;
  }
  if (data.length === 0) {
    return <p className="community-muted">{t("ranked.season.insufficient")}</p>;
  }
  return (
    <>
      <ul className="community-card-usage">
        {data.map(({ cardId, usage }) => (
          <li key={cardId}>
            <DeckGuideCardChip cardId={cardId} />
            <strong>{formatRankedWinrate({ value: usage, locale })}</strong>
          </li>
        ))}
      </ul>
      <p className="community-muted community-meta-note">
        {t("community.meta.cardsNote", { players: MIN_CARD_USAGE_PLAYERS, cardPlayers: MIN_PLAYERS_PER_CARD })}
      </p>
    </>
  );
}
