import { renderToStaticMarkup } from "react-dom/server";
import { rulesChapters, type RulesChapterId } from "@/learn/rules/rulesChapters";
import type { PublicPage } from "@/publicPages/PublicPage";
import { PublicPageShell } from "@/publicPages/PublicPageShell";
import { publicPages } from "@/publicPages/publicPages";
import { SITE_ORIGIN } from "@/publicPages/SITE_ORIGIN";
import { getRulesGuidePath } from "@/publicPages/rulesGuide/getRulesGuidePath";
import { RulesGuideChapterPage } from "@/publicPages/rulesGuide/RulesGuideChapterPage";
import { RulesGuideIndexPage } from "@/publicPages/rulesGuide/RulesGuideIndexPage";
import type { RulesGuideLocale } from "@/publicPages/rulesGuide/RulesGuideLocale";
import { SCREEN_PATHS } from "@/routes";

type Params = { template: string };
type PublicFile = { path: string; content: string };
type ReplaceParams = { html: string; pattern: RegExp; replacement: string };

const guideLocales: readonly RulesGuideLocale[] = ["en", "pt-BR"];
const guideChapterIds: readonly (RulesChapterId | undefined)[] = [undefined, ...rulesChapters.map(({ id }) => id)];

export function buildPublicPages({ template }: Params): PublicFile[] {
  return [
    ...publicPages.map((page) => ({ path: getFilePath(page.path), content: buildAppPage({ template, page }) })),
    ...guideLocales.flatMap((locale) =>
      guideChapterIds.map((chapterId) => ({
        path: getFilePath(getRulesGuidePath({ locale, chapterId })),
        content: buildGuidePage({ locale, chapterId }),
      })),
    ),
    { path: "sitemap.xml", content: buildSitemap() },
  ];
}

function getFilePath(path: string): string {
  return [...path.split("/").filter(Boolean), "index.html"].join("/");
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
}

function replaceRequired({ html, pattern, replacement }: ReplaceParams): string {
  if (!pattern.test(html)) {
    throw new Error(`index.html no longer contains ${pattern}`);
  }
  return html.replace(pattern, (_match, prefix: string) => `${prefix}${replacement}`);
}

type AppPageParams = { template: string; page: PublicPage };

function buildAppPage({ template, page }: AppPageParams): string {
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  const replacements = [
    { pattern: /(<title>)[^<]*/, replacement: title },
    { pattern: /(<meta\s+name="description"\s+content=")[^"]*/, replacement: description },
    { pattern: /(<meta\s+property="og:title"\s+content=")[^"]*/, replacement: title },
    { pattern: /(<meta\s+property="og:description"\s+content=")[^"]*/, replacement: description },
    { pattern: /(<meta\s+name="twitter:title"\s+content=")[^"]*/, replacement: title },
    { pattern: /(<meta\s+name="twitter:description"\s+content=")[^"]*/, replacement: description },
    { pattern: /(<div id="root">)/, replacement: renderToStaticMarkup(<PublicPageShell page={page} />) },
  ];
  const html = replacements.reduce(
    (current, replacement) => replaceRequired({ html: current, ...replacement }),
    template,
  );
  if (page.path === SCREEN_PATHS.home) {
    return html;
  }
  const canonical = `<link rel="canonical" href="${SITE_ORIGIN}${page.path}" />`;
  return html.replace("</head>", `  ${canonical}\n  </head>`);
}

type GuidePageParams = { locale: RulesGuideLocale; chapterId?: RulesChapterId };

function buildGuidePage({ locale, chapterId }: GuidePageParams): string {
  const page = chapterId ? (
    <RulesGuideChapterPage locale={locale} chapterId={chapterId} />
  ) : (
    <RulesGuideIndexPage locale={locale} />
  );
  return `<!doctype html>${renderToStaticMarkup(page)}`;
}

function buildSitemap(): string {
  const appEntries = publicPages.map((page) => `<url><loc>${SITE_ORIGIN}${page.path}</loc></url>`);
  const guideEntries = guideChapterIds.flatMap((chapterId) => {
    const alternates = guideLocales
      .map(
        (locale) =>
          `<xhtml:link rel="alternate" hreflang="${locale}" href="${SITE_ORIGIN}${getRulesGuidePath({ locale, chapterId })}"/>`,
      )
      .join("");
    return guideLocales.map(
      (locale) => `<url><loc>${SITE_ORIGIN}${getRulesGuidePath({ locale, chapterId })}</loc>${alternates}</url>`,
    );
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...appEntries,
    ...guideEntries,
    "</urlset>",
    "",
  ].join("\n");
}
