import { HomeAbout } from "@/home/HomeAbout";
import { I18nContext } from "@/i18n/I18nContext";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { translator } from "@/i18n/translator";
import type { PublicPage } from "@/publicPages/PublicPage";
import { publicPages } from "@/publicPages/publicPages";
import { getRulesGuidePath } from "@/publicPages/rulesGuide/getRulesGuidePath";
import { rulesGuideText } from "@/publicPages/rulesGuide/rulesGuideText";
import { SCREEN_PATHS } from "@/routes";

type Params = { page: PublicPage };

export function PublicPageShell({ page }: Params) {
  const isHome = page.path === SCREEN_PATHS.home;
  return (
    <I18nContext.Provider value={{ locale: DEFAULT_LOCALE, setLocale: () => undefined, t: translator(DEFAULT_LOCALE) }}>
      <main className="public-page-shell">
        <h1>{page.heading}</h1>
        <p>{page.description}</p>
        <nav aria-label="Aegis">
          <a href={getRulesGuidePath({ locale: "en" })}>{rulesGuideText.en.title}</a>
          {publicPages
            .filter((entry) => entry.path !== page.path)
            .map((entry) => (
              <a key={entry.path} href={entry.path}>
                {entry.heading}
              </a>
            ))}
        </nav>
        {isHome ? <HomeAbout /> : null}
      </main>
    </I18nContext.Provider>
  );
}
