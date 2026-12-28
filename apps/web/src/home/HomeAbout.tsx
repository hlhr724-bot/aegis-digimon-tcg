import { useTranslation } from "@/i18n/useTranslation";
import { getRulesGuidePath } from "@/publicPages/rulesGuide/getRulesGuidePath";
import { SCREEN_PATHS } from "@/routes";

export function HomeAbout() {
  const { t, locale } = useTranslation();
  return (
    <section className="home-card home-about" aria-labelledby="home-about-title">
      <h2 id="home-about-title" className="home-card__title">
        {t("home.about.title")}
      </h2>
      <p>{t("home.about.intro")}</p>
      <p>{t("home.about.start")}</p>
      <p className="home-about__links">
        <a href={getRulesGuidePath({ locale: locale === "pt-BR" ? "pt-BR" : "en" })}>{t("home.about.rules")}</a>
        <a href={SCREEN_PATHS.collection}>{t("home.about.cards")}</a>
        <a href={SCREEN_PATHS.community}>{t("home.about.decks")}</a>
        <a href={SCREEN_PATHS.tournaments}>{t("home.about.tournaments")}</a>
      </p>
    </section>
  );
}
