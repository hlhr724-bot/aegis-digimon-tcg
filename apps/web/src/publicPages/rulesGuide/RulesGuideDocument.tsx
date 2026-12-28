import type { ReactNode } from "react";
import type { RulesChapterId } from "@/learn/rules/rulesChapters";
import { SITE_ORIGIN } from "@/publicPages/SITE_ORIGIN";
import { getRulesGuidePath } from "@/publicPages/rulesGuide/getRulesGuidePath";
import type { RulesGuideLocale } from "@/publicPages/rulesGuide/RulesGuideLocale";
import { rulesGuideText } from "@/publicPages/rulesGuide/rulesGuideText";

type Params = {
  locale: RulesGuideLocale;
  chapterId?: RulesChapterId;
  title: string;
  description: string;
  children: ReactNode;
};

type BreadcrumbParams = { locale: RulesGuideLocale; chapterId?: RulesChapterId; title: string };

function buildBreadcrumbs({ locale, chapterId, title }: BreadcrumbParams): string {
  const guide = { name: rulesGuideText[locale].title, path: getRulesGuidePath({ locale }) };
  const trail = [{ name: "Aegis", path: "/" }, guide];
  if (chapterId) {
    trail.push({ name: title, path: getRulesGuidePath({ locale, chapterId }) });
  }
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((entry, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: entry.name,
      item: `${SITE_ORIGIN}${entry.path}`,
    })),
  }).replaceAll("<", "\\u003c");
}

export function RulesGuideDocument({ locale, chapterId, title, description, children }: Params) {
  const text = rulesGuideText[locale];
  const otherLocale = locale === "en" ? "pt-BR" : "en";
  const url = `${SITE_ORIGIN}${getRulesGuidePath({ locale, chapterId })}`;
  const englishUrl = `${SITE_ORIGIN}${getRulesGuidePath({ locale: "en", chapterId })}`;
  const portugueseUrl = `${SITE_ORIGIN}${getRulesGuidePath({ locale: "pt-BR", chapterId })}`;
  const image = `${SITE_ORIGIN}/branding/aegis-app-icon-512.png`;
  return (
    <html lang={locale}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{`${title} | Aegis`}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={url} />
        <link rel="alternate" hrefLang="en" href={englishUrl} />
        <link rel="alternate" hrefLang="pt-BR" href={portugueseUrl} />
        <link rel="alternate" hrefLang="x-default" href={englishUrl} />
        <meta property="og:site_name" content="Aegis" />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={url} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:image" content={image} />
        <meta name="twitter:card" content="summary" />
        <link rel="icon" href="/favicon.svg" />
        <link rel="stylesheet" href="/strategy-guides/guides.css" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: buildBreadcrumbs({ locale, chapterId, title }) }}
        />
      </head>
      <body>
        <a className="skip" href="#content">
          {text.skip}
        </a>
        <header>
          <a className="brand" href="/">
            AEGIS
          </a>
          <nav aria-label={text.navigation}>
            <a href={text.basePath}>{text.title}</a>
            <a href={getRulesGuidePath({ locale: otherLocale, chapterId })} hrefLang={otherLocale} lang={otherLocale}>
              {text.otherLanguage}
            </a>
            <a href="/play">{text.play}</a>
          </nav>
        </header>
        <main id="content">{children}</main>
        <footer>
          <span>{text.legal}</span>
        </footer>
      </body>
    </html>
  );
}
