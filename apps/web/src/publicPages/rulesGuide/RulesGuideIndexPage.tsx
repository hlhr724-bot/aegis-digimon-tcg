import { OFFICIAL_COMPREHENSIVE_RULES_URL } from "@/game/keywordGlossary";
import { getRulesGuideLabels } from "@/learn/rules/getRulesGuideLabels";
import { RulesGuideChapterList } from "@/publicPages/rulesGuide/RulesGuideChapterList";
import { RulesGuideDocument } from "@/publicPages/rulesGuide/RulesGuideDocument";
import type { RulesGuideLocale } from "@/publicPages/rulesGuide/RulesGuideLocale";
import { RulesGuidePlayPrompt } from "@/publicPages/rulesGuide/RulesGuidePlayPrompt";
import { rulesGuideText } from "@/publicPages/rulesGuide/rulesGuideText";

type Params = { locale: RulesGuideLocale };

export function RulesGuideIndexPage({ locale }: Params) {
  const text = rulesGuideText[locale];
  return (
    <RulesGuideDocument locale={locale} title={text.title} description={text.description}>
      <h1>{text.title}</h1>
      <p className="lede">{text.lede}</p>
      <RulesGuideChapterList locale={locale} />
      <RulesGuidePlayPrompt locale={locale} />
      <p>
        <a href={OFFICIAL_COMPREHENSIVE_RULES_URL}>{getRulesGuideLabels(locale).source}</a>
      </p>
    </RulesGuideDocument>
  );
}
