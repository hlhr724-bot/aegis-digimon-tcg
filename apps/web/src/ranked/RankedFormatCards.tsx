import type { RankedSeason } from "@aegis/shared/ranked/RankedContracts";
import { formatBanlistDate, type DeckFormat } from "@aegis/shared/deckFormat";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import { deckFormatLabel } from "@/screens/deckFormatLabel";

type Props = { season?: RankedSeason; seasons: RankedSeason[]; format: DeckFormat };

export function RankedFormatCards({ season, seasons, format }: Props) {
  const { t, locale } = useTranslation();
  const next = seasons.find((entry) => season && entry.startsAt === season.endsAt);
  const date = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" });
  return (
    <div className="ranked-format-cards">
      <section className="ranked-format-card ranked-format-card--current">
        <div className="ranked-format-card__heading">
          <Icons.PanelDeck size={22} />
          <h2>{t("ranked.format.current")}</h2>
        </div>
        <strong>{deckFormatLabel(format, t)}</strong>
        <p>{t("ranked.format.restrictions", { date: formatBanlistDate(format) })}</p>
        <div className="ranked-format-card__rules">
          <h3>{t("ranked.format.rules")}</h3>
          <ul>
            <li>{t("ranked.season.clock")}</li>
            {season?.bestOf?.includes(3) ? <li>{t("ranked.season.seriesClock")}</li> : null}
            <li>{t("ranked.format.legality")}</li>
          </ul>
        </div>
      </section>
      <section className="ranked-format-card ranked-format-card--next">
        <div className="ranked-format-card__heading">
          <Icons.Calendar size={22} />
          <h2>{t("ranked.format.next")}</h2>
        </div>
        <strong>
          {season ? t("ranked.format.starts", { date: date.format(season.endsAt) }) : t("common.loading")}
        </strong>
        <div className="ranked-format-card__formats">
          {next?.formats.length ? (
            next.formats.map((value) => <span key={value}>{deckFormatLabel(value, t)}</span>)
          ) : (
            <p>{t("ranked.format.unannounced")}</p>
          )}
        </div>
      </section>
    </div>
  );
}
