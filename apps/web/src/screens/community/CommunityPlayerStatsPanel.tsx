import { MATCH_HISTORY_LIMIT } from "@aegis/shared";
import type { CommunityPlayerStats } from "@aegis/shared/decks/CommunityPlayerStats";
import { useTranslation } from "@/i18n/useTranslation";
import type { TranslationKey } from "@/i18n/translationTypes";

type CommunityPlayerStatsPanelParams = { stats: CommunityPlayerStats };

export function CommunityPlayerStatsPanel({ stats }: CommunityPlayerStatsPanelParams) {
  const { t, locale } = useTranslation();
  const count = (value: number) => value.toLocaleString(locale);
  const winRate = stats.matches
    ? new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(stats.wins / stats.matches)
    : "—";
  const record = (wins: number, losses: number, draws: number) => `${count(wins)}–${count(losses)}–${count(draws)}`;
  const series = {
    wins: stats.rankedBestOfThreeWins,
    losses: stats.rankedBestOfThreeLosses,
    draws: stats.rankedBestOfThreeDraws,
  };
  const playedSeries = series.wins + series.losses + series.draws > 0;
  const bestOfLabel = (key: TranslationKey) => `${t("publicProfile.ranked")} · ${t(key)}`;
  const entries: { label: string; value: string }[] = [
    { label: t("profile.stats.matches"), value: count(stats.matches) },
    { label: t("profile.stats.wins"), value: count(stats.wins) },
    { label: t("profile.stats.winRate"), value: winRate },
    { label: t("publicProfile.ranked"), value: record(stats.rankedWins, stats.rankedLosses, stats.rankedDraws) },
    ...(playedSeries
      ? [
          {
            label: bestOfLabel("lobby.format.bestOf1"),
            value: record(
              stats.rankedWins - series.wins,
              stats.rankedLosses - series.losses,
              stats.rankedDraws - series.draws,
            ),
          },
          { label: bestOfLabel("lobby.format.bestOf3"), value: record(series.wins, series.losses, series.draws) },
        ]
      : []),
    { label: t("publicProfile.tournamentsWon"), value: count(stats.tournamentsWon) },
  ];
  return (
    <section className="community-player-stats" aria-labelledby="community-player-stats-title">
      <h3 id="community-player-stats-title" className="aegis-sr-only">
        {t("publicProfile.statsTitle")}
      </h3>
      <dl className="community-player-stats__list">
        {entries.map((entry) => (
          <div key={entry.label}>
            <dt>{entry.label}</dt>
            <dd>{entry.value}</dd>
          </div>
        ))}
      </dl>
      <p className="community-player-stats__scope">{t("publicProfile.statsScope", { limit: MATCH_HISTORY_LIMIT })}</p>
    </section>
  );
}
